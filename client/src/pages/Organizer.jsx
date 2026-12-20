import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Users, CalendarDays, ClipboardList, Save, Edit3, X, RefreshCw, QrCode, Download, FileText } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const empty = {
  title: '', description: '', type: 'club', tags: '', venue: '',
  startsAt: '', endsAt: '', registrationDeadline: '', capacity: 0,
  registrationMode: 'individual', teamSizeMin: 2, teamSizeMax: 4,
  fee: 0, baseCredits: 1
};
const localInput = value => {
  if (!value) return '';
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export default function Organizer() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') === 'attendees' ? 'attendees' : 'events');
  const [events, setEvents] = useState([]);
  const [selected, setSelected] = useState(null);
  const [attendees, setAttendees] = useState([]);
  const [attendanceSummary, setAttendanceSummary] = useState({ total: 0, attended: 0, attendanceRate: 0 });
  const [form, setForm] = useState(empty);
  const [show, setShow] = useState(false);
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [qrData, setQrData] = useState(null);
  const [grades, setGrades] = useState({});
  const [publishing, setPublishing] = useState(false);

  async function load() {
    const r = await api.get('/events/mine/created');
    const list = r.data.events || [];
    setEvents(list);
    return list;
  }

  async function openAttendees(e) {
    setSelected(e);
    setActiveTab('attendees');
    setSearchParams({ tab: 'attendees', eventId: e._id });
    try {
      const r = await api.get(`/events/${e._id}/attendees`);
      setAttendees(r.data.registrations || []);
      setAttendanceSummary(r.data.summary || { total: 0, attended: 0, attendanceRate: 0 });
    } catch (err) {
      setMessage(err.response?.data?.message || 'Could not load attendees');
    }
  }

  useEffect(() => {
    load().then(list => {
      const eventId = searchParams.get('eventId');
      if (searchParams.get('tab') === 'attendees') {
        setActiveTab('attendees');
        const target = list.find(x => x._id === eventId) || list[0];
        if (target) openAttendees(target);
      }
    }).catch(() => setEvents([]));
  }, []);

  async function downloadReport(event, format) {
    try {
      const r = await api.get(`/events/${event._id}/attendance-report?format=${format}`, { responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(event.title || 'event').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-attendance.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setMessage(err.response?.data?.message || `Could not download ${format.toUpperCase()} report`);
    }
  }

  function edit(k, v) { setForm(a => ({ ...a, [k]: v })); }

  function startCreate() {
    setEditing(null);
    setForm({ ...empty, type: user.role === 'club' ? 'club' : 'department' });
    setShow(true);
    setActiveTab('events');
    setMessage('');
  }

  function startEdit(e) {
    setEditing(e._id);
    setForm({
      title: e.title || '', description: e.description || '', type: e.type,
      tags: (e.tags || []).join(', '), venue: e.venue || '',
      startsAt: localInput(e.startsAt), endsAt: localInput(e.endsAt),
      registrationDeadline: localInput(e.registrationDeadline),
      capacity: e.capacity ?? 0, registrationMode: e.registrationMode || 'individual',
      teamSizeMin: e.teamSizeMin || 2, teamSizeMax: e.teamSizeMax || 4,
      fee: e.fee ?? 0, baseCredits: e.baseCredits ?? 1
    });
    setShow(true);
    setActiveTab('events');
    setMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function saveEvent(e) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    const payload = {
      ...form,
      tags: String(form.tags || '').split(',').map(s => s.trim()).filter(Boolean),
      registrationMode: form.registrationMode,
      teamSizeMin: form.registrationMode === 'team' ? Number(form.teamSizeMin) : 1,
      teamSizeMax: form.registrationMode === 'team' ? Number(form.teamSizeMax) : 1,
      startsAt: new Date(form.startsAt).toISOString(),
      endsAt: new Date(form.endsAt).toISOString(),
      registrationDeadline: form.registrationDeadline ? new Date(form.registrationDeadline).toISOString() : ''
    };
    try {
      if (editing) {
        await api.patch(`/events/${editing}`, payload);
        setMessage('Event details updated.');
      } else {
        await api.post('/events', payload);
        setMessage('Event published.');
      }
      setForm(empty); setShow(false); setEditing(null);
      await load();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Could not save event');
    } finally {
      setBusy(false);
    }
  }

  async function generateEventQr(event) {
    try {
      const minutes = Number(prompt('How many minutes should this shared event QR remain valid? (1–120)', '15'));
      if (!Number.isFinite(minutes) || minutes < 1 || minutes > 120) return;
      const r = await api.post(`/registrations/events/${event._id}/participation-qr`, { validityMinutes: minutes });
      setQrData({ ...r.data, eventId: event._id });
    } catch (e) {
      setMessage(e.response?.data?.message || 'Could not generate event QR');
    }
  }

  async function cancelEvent(event) {
    if (!window.confirm(`Cancel "${event.title}"? All registered students will be notified.`)) return;
    try {
      const r = await api.post(`/events/${event._id}/cancel`);
      setMessage(r.data.message);
      await load();
    } catch (e) {
      setMessage(e.response?.data?.message || 'Could not cancel event');
    }
  }

  async function publishResults() {
    if (!selected) return;
    const participants = attendees.filter(x => ['participated', 'verified', 'attended'].includes(x.participationStatus));
    if (!participants.length) {
      setMessage('At least one student must scan the shared QR before results can be published.');
      return;
    }
    const results = participants.map(reg => ({ registrationId: reg._id, result: grades[reg._id] || 'participant' }));
    setPublishing(true);
    try {
      const r = await api.post(`/registrations/events/${selected._id}/results`, { results });
      setMessage(r.data.message);
      setQrData(null);
      const list = await load();
      const refreshed = list.find(x => x._id === selected._id);
      await openAttendees(refreshed || selected);
    } catch (e) {
      setMessage(e.response?.data?.message || 'Could not publish results');
    } finally {
      setPublishing(false);
    }
  }

  return (
    <>
      <div className="organizer-head">
        <div>
          <span className="eyebrow">ORGANIZER WORKSPACE</span>
          <h2>Manage your events</h2>
          <p>Create events, monitor attendance percentages, download CSV/PDF reports, and publish results.</p>
        </div>
        <button className="primary-btn" onClick={startCreate}><Plus size={17} /> Create event</button>
      </div>

      <div className="tabs" style={{ marginBottom: 18 }}>
        <button className={activeTab === 'events' ? 'active' : ''} onClick={() => { setActiveTab('events'); setSearchParams({}); }}>
          Events ({events.length})
        </button>
        <button className={activeTab === 'attendees' ? 'active' : ''} onClick={() => {
          setActiveTab('attendees');
          const target = selected || events[0];
          if (target) openAttendees(target);
        }}>
          Attendees & Reports
        </button>
      </div>

      {message && <div className="success message-box">{message}</div>}

      {show && (
        <form className="create-form" onSubmit={saveEvent}>
          <div className="form-head">
            <div><span className="eyebrow">{editing ? 'UPDATE CAMPUS ACTIVITY' : 'NEW CAMPUS ACTIVITY'}</span><h3>{editing ? 'Edit event information' : 'Event information'}</h3></div>
            <button className="subtle-btn" type="button" onClick={() => { setShow(false); setEditing(null); }}><X size={14} /> Close</button>
          </div>
          <div className="form-grid">
            <div><label>Event title</label><input required minLength="3" value={form.title} onChange={e => edit('title', e.target.value)} /></div>
            <div><label>Event category</label><select value={form.type} onChange={e => edit('type', e.target.value)}>{(user.role === 'club' || user.role === 'admin') && <option value="club">Club event</option>}{(user.role === 'department' || user.role === 'admin') && <option value="department">Department event</option>}<option value="other">Other event</option></select></div>
            <div className="span-two"><label>Description</label><textarea required minLength="5" rows="3" value={form.description} onChange={e => edit('description', e.target.value)} /></div>
            <div className="span-two"><label>Genres / Tags</label><input value={form.tags} onChange={e => edit('tags', e.target.value)} placeholder="Coding, Technical, Hackathons" /></div>
            <div><label>Venue</label><input required value={form.venue} onChange={e => edit('venue', e.target.value)} /></div>
            <div><label>Registration deadline</label><input type="datetime-local" value={form.registrationDeadline} onChange={e => edit('registrationDeadline', e.target.value)} /></div>
            <div><label>Starts at</label><input required type="datetime-local" value={form.startsAt} onChange={e => edit('startsAt', e.target.value)} /></div>
            <div><label>Ends at</label><input required type="datetime-local" value={form.endsAt} onChange={e => edit('endsAt', e.target.value)} /></div>
            <div><label>Participation mode</label><select value={form.registrationMode} onChange={e => edit('registrationMode', e.target.value)}><option value="individual">Individual</option><option value="team">Team</option></select></div>
            {form.registrationMode === 'team' && (
              <>
                <div><label>Min team size (capacity)</label><input type="number" min="1" max="10" required value={form.teamSizeMin} onChange={e => edit('teamSizeMin', e.target.value)} /></div>
                <div><label>Max team size (capacity)</label><input type="number" min={form.teamSizeMin || 1} max="10" required value={form.teamSizeMax} onChange={e => edit('teamSizeMax', e.target.value)} /></div>
              </>
            )}
            <div><label>Capacity (0 = unlimited)</label><input type="number" min="0" value={form.capacity} onChange={e => edit('capacity', e.target.value)} /></div>
            <div><label>Entry fee (₹)</label><input type="number" min="0" value={form.fee} onChange={e => edit('fee', e.target.value)} /></div>
            <div><label>Base credit points</label><input type="number" min="0" value={form.baseCredits} onChange={e => edit('baseCredits', e.target.value)} /></div>
          </div>
          <button className="primary-btn" disabled={busy}><Save size={16} />{busy ? 'Saving…' : editing ? 'Save changes' : 'Publish event'}</button>
        </form>
      )}

      {activeTab === 'events' && (
        <>
          <div className="organizer-stats">
            <div><CalendarDays /><b>{events.length}</b><span>Events created</span></div>
            <div><ClipboardList /><b>{events.filter(e => new Date(e.startsAt) > new Date()).length}</b><span>Upcoming events</span></div>
          </div>
          <div className="table-panel">
            <div className="panel-title">
              <div><span className="eyebrow">YOUR ACTIVITIES</span><h3>Created events</h3></div>
              <button className="subtle-btn" onClick={() => load()}><RefreshCw size={13} /> Refresh</button>
            </div>
            {events.length ? events.map(e => (
              <div className="manage-event" key={e._id}>
                <div className={`mini-art ${e.type}`}>{e.type === 'club' ? '✳' : e.type === 'other' ? '◆' : '◈'}</div>
                <div className="manage-event-info">
                  <b>{e.title}</b>
                  <span>
                    {new Date(e.startsAt).toLocaleString()} · {e.venue} · {e.registeredCount || 0} reg · <strong>{e.attendanceRate ?? 0}% attendance</strong>
                  </span>
                </div>
                <span className="status-pill">{e.resultsPublishedAt ? 'results published' : e.status}</span>
                <button className="outline-btn" onClick={() => startEdit(e)}><Edit3 size={14} /> Edit</button>
                <button className="outline-btn" disabled={!!e.resultsPublishedAt} onClick={() => generateEventQr(e)}><QrCode size={14} /> QR</button>
                <button className="outline-btn" onClick={() => openAttendees(e)}><Users size={15} /> Attendees</button>
                {e.status !== 'cancelled' && !e.resultsPublishedAt && (
                  <button className="danger-btn" onClick={() => cancelEvent(e)}><X size={14} /> Cancel</button>
                )}
              </div>
            )) : <div className="empty-state compact">No events yet.</div>}
          </div>
        </>
      )}

      {activeTab === 'attendees' && (
        <div className="attendee-panel">
          <div className="panel-title" style={{ flexWrap: 'wrap', gap: 12 }}>
            <div>
              <span className="eyebrow">EVENT REGISTRATIONS & ATTENDANCE</span>
              <h3>{selected ? selected.title : 'Select an event'}</h3>
              {selected && (
                <p>
                  Registered: <b>{attendanceSummary.total}</b> · Attended: <b>{attendanceSummary.attended}</b> · Attendance Rate: <b>{attendanceSummary.attendanceRate}%</b>
                </p>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                value={selected?._id || ''}
                onChange={e => {
                  const found = events.find(x => x._id === e.target.value);
                  if (found) openAttendees(found);
                }}
              >
                {events.map(ev => <option key={ev._id} value={ev._id}>{ev.title}</option>)}
              </select>
              {selected && (
                <>
                  <button className="outline-btn" onClick={() => downloadReport(selected, 'csv')}><Download size={14} /> CSV</button>
                  <button className="outline-btn" onClick={() => downloadReport(selected, 'pdf')}><FileText size={14} /> PDF</button>
                </>
              )}
            </div>
          </div>

          {attendees.length ? attendees.map(reg => (
            <div className="attendee-row" key={reg._id}>
              <div className="avatar small">{reg.student?.name?.[0] || 'S'}</div>
              <div className="attendee-name">
                <b>{reg.student?.name}{reg.teamName ? ` · Team ${reg.teamName}` : ''}</b>
                <span>{reg.student?.studentId || reg.student?.email} · {reg.student?.credits} credits</span>
              </div>
              <span className={`status-pill ${['participated', 'success'].includes(reg.participationStatus) ? 'verified-pill' : ''}`}>
                {reg.participationStatus === 'success' ? 'Success' : ['participated', 'verified', 'attended'].includes(reg.participationStatus) ? 'Participated' : 'Not scanned'}
              </span>
              {selected?.resultsPublishedAt || reg.certificateIssued ? (
                <span className="status-pill">{reg.result} · {reg.creditsAwarded} pts</span>
              ) : (
                <select aria-label={`Grade for ${reg.student?.name}`} disabled={!['participated', 'verified', 'attended'].includes(reg.participationStatus)} value={grades[reg._id] || 'participant'} onChange={e => setGrades(a => ({ ...a, [reg._id]: e.target.value }))}>
                  <option value="participant">Participant</option>
                  <option value="first">1st place</option>
                  <option value="second">2nd place</option>
                  <option value="third">3rd place</option>
                </select>
              )}
            </div>
          )) : <p className="muted pad">No registered students yet.</p>}

          {selected && attendees.length > 0 && !selected.resultsPublishedAt && (
            <div className="publish-results">
              <p>Assign 1st, 2nd and 3rd place based on performance. All students who scanned successfully receive a certificate.</p>
              <button className="primary-btn" disabled={publishing || !attendees.some(x => ['participated', 'verified', 'attended'].includes(x.participationStatus))} onClick={publishResults}>
                {publishing ? 'Publishing results…' : 'Finalize grading & issue all certificates'}
              </button>
            </div>
          )}
        </div>
      )}

      {qrData && (
        <div className="qr-modal-backdrop">
          <div className="qr-modal">
            <div className="panel-title">
              <div><span className="eyebrow">SHARED EVENT QR</span><h3>{qrData.eventTitle}</h3></div>
              <button className="subtle-btn" onClick={() => setQrData(null)}>Close</button>
            </div>
            <div className="shared-qr"><QRCodeSVG value={qrData.token} size={240} level="H" includeMargin /></div>
            <p>All registered students use this same QR once. Valid until {new Date(qrData.expiresAt).toLocaleString()}.</p>
            <textarea readOnly rows="3" value={qrData.token} />
            <button className="outline-btn" onClick={() => navigator.clipboard.writeText(qrData.token)}>Copy token</button>
          </div>
        </div>
      )}
    </>
  );
}
