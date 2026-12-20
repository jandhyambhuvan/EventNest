import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Users, ClipboardList, Plus, ArrowUpRight, Building2, GraduationCap, Star, MessageSquareHeart } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import '../dashboard-mindwaves.css';

function EventRows({ events, emptyTitle, emptyText, emptyAction = false, completed = false }) {
  if (!events.length) return <div className="empty-state"><div>✳</div><h3>{emptyTitle}</h3><p>{emptyText}</p>{emptyAction && <Link className="primary-btn" to="/organizer"><Plus size={16}/> Create your first event</Link>}</div>;
  return <div className="table-panel organizer-upcoming">{events.map(e => <div className="manage-event mw-manage-row" key={e._id}><div className={`mini-art ${e.type}`}>{e.type === 'club' ? '✳' : '◈'}</div><div className="manage-event-info"><b>{e.title}</b><span>{new Date(e.startsAt).toLocaleString()} · {e.venue}</span></div><span className="status-pill">{completed ? 'Completed' : (e.status || 'Published')}</span><Link className="outline-btn" to="/organizer">Manage</Link></div>)}</div>;
}

export default function OrganizerDashboard() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [events, setEvents] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);
  const [fbSummary, setFbSummary] = useState({ total: 0, avgRating: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/events/mine/created').then(r => setEvents(r.data.events || [])).catch(() => setEvents([])),
      api.get('/events/feedback/received').then(r => {
        setFeedbacks(r.data.feedbacks || []);
        setFbSummary(r.data.summary || { total: 0, avgRating: 0 });
      }).catch(() => {})
    ]).finally(() => setLoading(false));
  }, []);

  const now = new Date();
  const upcoming = useMemo(() => events.filter(e => new Date(e.startsAt) >= now && e.status !== 'cancelled').sort((a,b) => new Date(a.startsAt)-new Date(b.startsAt)), [events]);
  const completedEvents = useMemo(() => events.filter(e => e.status !== 'cancelled' && (e.status === 'completed' || new Date(e.endsAt) < now)).sort((a,b) => new Date(b.endsAt)-new Date(a.endsAt)), [events]);
  const label = user.role === 'department' ? (user.department || user.name) : (user.clubName || user.name);
  const kind = user.role === 'department' ? 'Department' : 'Club';

  return (
    <div className="mw-dash-shell">
      <div className="mw-dash-hero">
        <div>
          <span className="eyebrow">{kind.toUpperCase()} PORTAL · VERIFIED ORGANIZER</span>
          <h2>Welcome, <em>{label}</em></h2>
          <p>This workspace is dedicated to your {kind.toLowerCase()}. Create events, manage registrations, review student feedback and publish results.</p>
          <div className="mw-dash-actions" style={{ marginTop: 16 }}>
            <Link className="primary-btn organizer-cta" to="/organizer"><Plus size={16}/> {t('manageEvents')} <ArrowUpRight size={15}/></Link>
          </div>
        </div>
        <div className="welcome-graphic">{user.role === 'department' ? <Building2 size={68}/> : <Users size={68}/>}</div>
      </div>

      <div className="mw-metric-grid">
        <div className="mw-metric-card"><div className="metric-icon violet"><CalendarDays/></div><div><span>{t('totalEvents')}</span><b>{events.length}</b><small>Created by this {kind.toLowerCase()}</small></div></div>
        <div className="mw-metric-card"><div className="metric-icon green"><ClipboardList/></div><div><span>{t('upcomingEvents').toUpperCase()}</span><b>{upcoming.length}</b><small>Published activities ahead</small></div></div>
        <div className="mw-metric-card"><div className="metric-icon orange"><GraduationCap/></div><div><span>{t('completedEvents').toUpperCase()}</span><b>{completedEvents.length}</b><small>Past events</small></div></div>
        <div className="mw-metric-card"><div className="metric-icon violet"><Star/></div><div><span>{t('avgRating')}</span><b>{fbSummary.avgRating || '—'}</b><small>{fbSummary.total} student reviews</small></div></div>
      </div>

      <div className="section-heading organizer-section-heading"><div><span className="eyebrow">YOUR ORGANIZATION</span><h2>{t('upcomingEvents')}</h2></div><Link className="text-link" to="/organizer">{t('manageEvents')} <ArrowUpRight size={15}/></Link></div>
      {loading ? <div className="empty-state">Loading your events…</div> : <EventRows events={upcoming.slice(0,5)} emptyTitle="No upcoming events" emptyText="Your upcoming published events will appear here." emptyAction={!events.length}/>}

      <div className="section-heading organizer-section-heading"><div><span className="eyebrow">EVENT ARCHIVE</span><h2>{t('completedEvents')}</h2></div><span className="result-count">{completedEvents.length} completed</span></div>
      {loading ? <div className="empty-state">Loading completed events…</div> : <EventRows events={completedEvents} emptyTitle="No completed events yet" emptyText="Events move into this section automatically after their scheduled end time, or when marked completed." completed/>}

      <div className="section-heading organizer-section-heading">
        <div>
          <span className="eyebrow">{t('studentVoice')}</span>
          <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><MessageSquareHeart size={20}/> {t('feedbackReceived')}</h2>
        </div>
        <span className="result-count">{fbSummary.total} reviews</span>
      </div>
      {loading ? (
        <div className="empty-state">Loading feedback…</div>
      ) : !feedbacks.length ? (
        <div className="empty-state"><h3>{t('noFeedbackYet')}</h3><p>{t('feedbackReceivedSub')}</p></div>
      ) : (
        <div className="table-panel">
          {feedbacks.map(fb => (
            <div className="manage-event mw-manage-row" key={fb._id} style={{ alignItems: 'flex-start' }}>
              <div className="manage-event-info">
                <b>{fb.event?.title || 'Event'}</b>
                <span style={{ display: 'block', marginTop: 2 }}>
                  {fb.student?.name || 'Student'}{fb.student?.studentId ? ` (${fb.student.studentId})` : ''} · {new Date(fb.updatedAt || fb.createdAt).toLocaleDateString()}
                </span>
                {fb.comment && <p style={{ margin: '6px 0 0', fontSize: 13 }}>{fb.comment}</p>}
              </div>
              <span className="status-pill verified-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Star size={13} fill="#f59e0b" color="#f59e0b" /> {fb.rating}/5
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
