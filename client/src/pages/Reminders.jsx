import { useEffect, useState } from 'react';
import { BellRing, BellOff, Clock, MapPin, CheckCircle2, AlertCircle, Save, Plus, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const PRESET_OFFSETS = [
  { label: '24 hrs before', value: 1440 },
  { label: '12 hrs before', value: 720 },
  { label: '1 hr before', value: 60 },
  { label: '30 min before', value: 30 },
  { label: '10 min before', value: 10 },
  { label: '5 min before', value: 5 }
];

function formatOffset(mins) {
  if (mins >= 1440 && mins % 1440 === 0) return `${mins / 1440} day${mins / 1440 > 1 ? 's' : ''} before`;
  if (mins >= 60 && mins % 60 === 0) return `${mins / 60} hr${mins / 60 > 1 ? 's' : ''} before`;
  return `${mins} min before`;
}

export default function Reminders() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(true);
  const [offsets, setOffsets] = useState([1440, 30, 10, 5]);
  const [customMin, setCustomMin] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const loadEvents = user.role === 'student'
      ? api.get('/registrations/mine').then(r => (r.data.registrations || []).map(x => x.event).filter(Boolean))
      : api.get('/events/mine/created').then(r => r.data.events || []);

    Promise.all([
      loadEvents.catch(() => []),
      api.get('/notifications').then(r => r.data.notifications || []).catch(() => []),
      api.get('/notifications/reminders/preferences').then(r => r.data.reminderPreferences).catch(() => null)
    ]).then(([evs, notifs, prefs]) => {
      setEvents(evs);
      setNotifications(notifs.filter(n => n.category === 'deadline' || /starts in|deadline/i.test(n.title || '')));
      if (prefs) {
        setEnabled(prefs.enabled !== false);
        setOffsets(Array.isArray(prefs.offsets) && prefs.offsets.length ? prefs.offsets : [1440, 30, 10, 5]);
      }
    }).finally(() => setLoading(false));
  }, [user.role]);

  function toggleOffset(val) {
    setOffsets(prev => prev.includes(val) ? prev.filter(x => x !== val) : [...prev, val].sort((a, b) => b - a));
  }

  function addCustomOffset() {
    const n = Math.round(Number(customMin));
    if (!Number.isFinite(n) || n < 1 || n > 10080) return;
    if (!offsets.includes(n)) setOffsets(prev => [...prev, n].sort((a, b) => b - a));
    setCustomMin('');
  }

  async function savePreferences(nextEnabled = enabled, nextOffsets = offsets) {
    setSaving(true);
    setMsg('');
    try {
      const r = await api.patch('/notifications/reminders/preferences', { enabled: nextEnabled, offsets: nextOffsets });
      setEnabled(r.data.reminderPreferences.enabled);
      setOffsets(r.data.reminderPreferences.offsets);
      setMsg(r.data.message || 'Reminder settings updated.');
    } catch (e) {
      setMsg(e.response?.data?.message || 'Could not save reminder preferences.');
    } finally {
      setSaving(false);
    }
  }

  const now = Date.now();
  const upcoming = events
    .filter(e => new Date(e.startsAt).getTime() > now)
    .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));

  function getSchedule(startsAt) {
    const startMs = new Date(startsAt).getTime();
    const diffMin = Math.round((startMs - now) / 60000);
    return offsets.map(mins => ({
      label: formatOffset(mins),
      triggerMs: startMs - mins * 60 * 1000,
      done: diffMin <= mins
    }));
  }

  function formatCountdown(startsAt) {
    const mins = Math.max(0, Math.round((new Date(startsAt).getTime() - now) / 60000));
    if (mins >= 1440) return `In ${Math.floor(mins / 1440)}d ${Math.floor((mins % 1440) / 60)}h`;
    if (mins >= 60) return `In ${Math.floor(mins / 60)}h ${mins % 60}m`;
    return `In ${mins} min`;
  }

  return (
    <div className="reminders-page">
      <div className="organizer-head">
        <div>
          <span className="eyebrow">EVENT ALERTS & SCHEDULE</span>
          <h2>Reminders</h2>
          <p>Turn reminders on or off and customize when alerts are sent before your events start.</p>
        </div>
        <button
          className={enabled ? 'primary-btn' : 'outline-btn'}
          onClick={() => {
            const next = !enabled;
            setEnabled(next);
            savePreferences(next, offsets);
          }}
          disabled={saving}
        >
          {enabled ? <><BellRing size={16} /> Reminders ON</> : <><BellOff size={16} /> Reminders OFF</>}
        </button>
      </div>

      {msg && <div className="success message-box">{msg}</div>}

      <div className="table-panel" style={{ marginBottom: 24 }}>
        <div className="panel-title">
          <div>
            <span className="eyebrow">PERSONAL PREFERENCES</span>
            <h3>Edit Reminder Timing</h3>
          </div>
          <button className="primary-btn" onClick={() => savePreferences(enabled, offsets)} disabled={saving}>
            <Save size={15} /> {saving ? 'Saving…' : 'Save settings'}
          </button>
        </div>
        <p className="muted" style={{ marginTop: 0, fontSize: 13.5 }}>
          {enabled ? 'Select the alert intervals you want to receive before each event:' : 'Reminders are currently turned OFF. Turn them back ON to receive alerts.'}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '12px 0' }}>
          {PRESET_OFFSETS.map(p => (
            <button
              key={p.value}
              type="button"
              className={offsets.includes(p.value) ? 'primary-btn' : 'outline-btn'}
              style={{ padding: '7px 12px' }}
              onClick={() => toggleOffset(p.value)}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 10 }}>
          <input
            type="number"
            min="1"
            max="10080"
            value={customMin}
            onChange={e => setCustomMin(e.target.value)}
            placeholder="Custom minutes before (e.g. 45)"
            style={{ maxWidth: 260, padding: '8px 12px', borderRadius: 8, border: '1px solid var(--cc-line)' }}
          />
          <button type="button" className="outline-btn" onClick={addCustomOffset}><Plus size={14} /> Add</button>
        </div>
        {offsets.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
            {offsets.map(m => (
              <span key={m} className="registered-pill verified" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
                {formatOffset(m)}
                <button type="button" onClick={() => toggleOffset(m)} style={{ border: 0, background: 'none', color: 'inherit', cursor: 'pointer', padding: 0, display: 'inline-flex' }} title="Remove">
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="section-heading">
        <div>
          <span className="eyebrow">UPCOMING TIMELINE</span>
          <h2>Scheduled Event Reminders</h2>
        </div>
        <span className="result-count">{upcoming.length} upcoming</span>
      </div>

      {loading ? (
        <div className="empty-state">Loading reminders…</div>
      ) : upcoming.length ? (
        <div className="table-panel">
          {upcoming.map(ev => (
            <div key={ev._id} className="manage-event" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <b style={{ fontSize: 16 }}>{ev.title}</b>
                  <div style={{ fontSize: 13, color: 'var(--cc-muted)', display: 'flex', gap: 12, marginTop: 4 }}>
                    <span><Clock size={13} style={{ verticalAlign: 'middle' }} /> {new Date(ev.startsAt).toLocaleString()}</span>
                    <span><MapPin size={13} style={{ verticalAlign: 'middle' }} /> {ev.venue}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="status-pill">{formatCountdown(ev.startsAt)}</span>
                  {user.role === 'student' && <Link className="outline-btn" to={`/events/${ev._id}`}>Details</Link>}
                </div>
              </div>
              {enabled ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {getSchedule(ev.startsAt).map(s => (
                    <span
                      key={s.label}
                      className={`registered-pill ${s.done ? 'verified' : ''}`}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, padding: '4px 10px' }}
                    >
                      {s.done ? <CheckCircle2 size={12} /> : <BellRing size={12} />}
                      {s.label} ({s.done ? 'Sent / Due' : new Date(s.triggerMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                    </span>
                  ))}
                </div>
              ) : (
                <span className="muted" style={{ fontSize: 13 }}>Reminders are paused for your account.</span>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <div><BellRing size={32} /></div>
          <h3>No upcoming event reminders</h3>
          <p>{user.role === 'student' ? 'Register for upcoming events to track their reminders here.' : 'Create an upcoming event to automatically schedule reminders for registered students.'}</p>
        </div>
      )}

      <div className="section-heading" style={{ marginTop: 28 }}>
        <div>
          <span className="eyebrow">RECENT ALERTS</span>
          <h2>Sent Reminder Notifications</h2>
        </div>
      </div>
      <div className="table-panel">
        {notifications.length ? notifications.slice(0, 15).map(n => (
          <div key={n._id} className="manage-event">
            <AlertCircle size={18} style={{ color: 'var(--cc-accent)', flexShrink: 0 }} />
            <div className="manage-event-info">
              <b>{n.title}</b>
              <span>{n.message}</span>
            </div>
            <small style={{ color: 'var(--cc-muted)', fontSize: 12 }}>{new Date(n.createdAt).toLocaleString()}</small>
          </div>
        )) : <p className="muted pad">No reminder notifications triggered yet.</p>}
      </div>
    </div>
  );
}
