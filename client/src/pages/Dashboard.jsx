import { useEffect, useRef, useState } from 'react';
import { MapPin, ArrowUpRight, Ticket, Star, Trophy, Wallet, Volume2, Sparkles, Users, ScanLine } from 'lucide-react';
import { Link, useSearchParams, useLocation } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import '../dashboard-mindwaves.css';

function EventCard({ event, registered = false, registration = null, delay = 0 }) {
  const { t } = useI18n();
  const cardRef = useRef(null);

  const handleMove = (e) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.transform = `perspective(900px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg) translateY(-5px)`;
  };

  const handleLeave = () => {
    if (cardRef.current) cardRef.current.style.transform = '';
  };

  async function certificate() {
    try {
      const r = await api.get(`/registrations/${registration._id}/certificate`, { responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a'); a.href = url; a.download = `${event.title}-certificate.pdf`; a.click(); URL.revokeObjectURL(url);
    } catch (e) { alert(e.response?.data?.message || 'Certificate is not available yet'); }
  }
  const status = registration?.participationStatus;
  const successful = status === 'success';
  const participated = ['participated', 'success', 'verified', 'attended'].includes(status);
  const typeLabel = event.type === 'club' ? 'CLUB EVENT' : event.type === 'other' ? 'OTHER EVENT' : 'DEPARTMENT EVENT';
  const symbol = event.type === 'club' ? '✳' : event.type === 'other' ? '◆' : '◈';
  const hasLimit = event.capacity > 0;
  const remaining = typeof event.remainingSlots === 'number' ? event.remainingSlots : (hasLimit ? Math.max(0, event.capacity - (event.registeredCount || 0)) : null);

  return (
    <article
      ref={cardRef}
      className="event-card mw-dash-card mw-dash-reveal is-visible"
      style={{ '--delay': `${delay}ms` }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      <div className={`event-art ${event.type}`}>
        <span className="event-type">{typeLabel}</span>
        <div className="art-symbol">{symbol}</div>
      </div>
      <div className="event-info">
        <div className="event-date">{new Date(event.startsAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', weekday: 'short' })} · {new Date(event.startsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
        <h3>{event.title}</h3>
        <p>{event.description}</p>
        {event.matchReasons?.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {event.matchReasons.map(r => (
              <span key={r} className="registered-pill verified" style={{ fontSize: 12, padding: '3px 9px' }}>
                <Sparkles size={12} style={{ marginRight: 3 }} />{r}
              </span>
            ))}
          </div>
        )}
        <div className="event-meta">
          <span><MapPin size={15} />{event.venue}</span>
          <span><Star size={15} />{event.baseCredits} base credits</span>
          {event.registrationMode === 'team' && <span><Users size={15} />Team ({event.teamSizeMin}–{event.teamSizeMax})</span>}
          {hasLimit && (
            <span className={`slot-badge ${remaining === 0 ? 'full' : remaining <= 5 ? 'low' : ''}`}>
              {remaining === 0 ? 'Event full' : `${remaining} / ${event.capacity} slots left`}
            </span>
          )}
        </div>
        <div className="event-bottom">
          <span className="fee">{event.fee > 0 ? `₹${event.fee}` : t('free')}</span>
          <div className="card-actions">
            {registered && (() => {
              const eventEnded = event.status === 'completed' || new Date(event.endsAt) < new Date() || successful;
              if (eventEnded) {
                return (
                  <span className={`registered-pill ${participated ? 'verified' : 'not-attended'}`} style={!participated ? { background: 'rgba(239,68,68,0.12)', color: '#dc2626', borderColor: 'rgba(239,68,68,0.28)' } : {}}>
                    {participated ? 'Attended' : 'Not Attended'}
                  </span>
                );
              }
              return <span className={`registered-pill ${participated ? 'verified' : ''}`}>{participated ? 'Attended' : registration?.status === 'waitlisted' ? 'Waitlisted' : 'Registered'}</span>;
            })()}
            {registered && successful && registration?.certificateIssued && <button className="text-link cert-link" onClick={certificate}>{t('certificate')}</button>}
            <Link className="text-link" to={`/events/${event._id}`}>{t('viewDetails')} <ArrowUpRight size={16} /></Link>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function Dashboard() {
  const { user, setUser } = useAuth();
  const { t, speak } = useI18n();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const categoryParam = searchParams.get('category') || '';
  const isCategoryView = location.pathname === '/events' && ['department', 'club', 'other'].includes(categoryParam);

  const [events, setEvents] = useState([]);
  const [recommended, setRecommended] = useState([]);
  const [registered, setRegistered] = useState([]);
  const [tab, setTab] = useState('future');
  const tabOrder = ['future', 'registered', 'completed'];
  const tabIndex = Math.max(0, tabOrder.indexOf(tab));
  const [touchStartX, setTouchStartX] = useState(null);
  function handleTouchStart(e) {
    setTouchStartX(e.touches?.[0]?.clientX ?? null);
  }
  function handleTouchEnd(e) {
    if (touchStartX === null) return;
    const endX = e.changedTouches?.[0]?.clientX ?? touchStartX;
    const diff = endX - touchStartX;
    if (Math.abs(diff) > 55) {
      if (diff < 0 && tabIndex < tabOrder.length - 1) setTab(tabOrder[tabIndex + 1]);
      if (diff > 0 && tabIndex > 0) setTab(tabOrder[tabIndex - 1]);
    }
    setTouchStartX(null);
  }
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setTab('future');
  }, [categoryParam, location.pathname]);

  useEffect(() => {
    const reqs = [
      api.get('/events'),
      api.get('/registrations/mine').catch(() => ({ data: { registrations: [] } })),
      api.get('/auth/me')
    ];
    if (user?.role === 'student') {
      reqs.push(api.get('/events/recommendations').catch(() => ({ data: { recommendations: [] } })));
    }
    Promise.all(reqs).then(([a, b, c, d]) => {
      setEvents(a.data.events || []);
      setRegistered(b.data.registrations || []);
      setUser(c.data.user);
      if (d) setRecommended(d.data.recommendations || []);
    }).finally(() => setLoading(false));
  }, [setUser, user?.role]);

  const byCategory = (list) => isCategoryView ? list.filter(e => e.type === categoryParam) : list;
  const futureList = isCategoryView
    ? byCategory(events.filter(e => new Date(e.startsAt) > new Date() && !registered.some(r => r.event?._id === e._id)))
    : recommended;
  const nowTs = Date.now();
  const isRegCompleted = (r) => r.event && (r.participationStatus === 'success' || r.event.status === 'completed' || new Date(r.event.endsAt).getTime() < nowTs);
  const registeredList = byCategory(registered.filter(r => r.event && !isRegCompleted(r)).map(r => r.event));
  const completedList = byCategory(registered.filter(r => isRegCompleted(r)).map(r => r.event));
  const filtered = tab === 'future' ? futureList : tab === 'completed' ? completedList : registeredList;
  const registrationFor = id => registered.find(r => r.event?._id === id);

  const headingTitle = isCategoryView
    ? (categoryParam === 'department' ? t('deptEvents') : categoryParam === 'club' ? t('clubEvents') : t('otherEvents'))
    : 'Personalized Recommendations';

  return (
    <div className="mw-dash-shell">
      {!isCategoryView && (
        <>
          <div className="mw-dash-hero">
            <div>
              <span className="eyebrow">YOUR CAMPUS EXPERIENCE</span>
              <h2>{t('welcomeTitle')}</h2>
              <p>{t('welcomeSub')}</p>
            </div>
            <div className="mw-dash-actions">
              <button className="subtle-btn" onClick={() => speak(`${headingTitle}. ${filtered.length} ${t('eventsCount')}`)} title={t('speak')} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Volume2 size={18} /> {t('speak')}
              </button>
            </div>
          </div>

          {user.role === 'student' ? (
            <div className="mw-metric-grid">
              <div className="mw-metric-card"><div className="metric-icon violet"><Wallet /></div><div><span>YOUR CREDIT POINTS</span><b>{user.credits || 0}</b><small>Accumulated achievements</small></div></div>
              <div className="mw-metric-card"><div className="metric-icon orange"><Ticket /></div><div><span>REGISTERED EVENTS</span><b>{registered.length}</b><small>Events you're part of</small></div></div>
              <div className="mw-metric-card"><div className="metric-icon green"><Trophy /></div><div><span>SUCCESSFUL EVENTS</span><b>{registered.filter(r => r.event && r.participationStatus === 'success').length}</b><small>Completed participation records</small></div></div>
            </div>
          ) : (
            <div className="organizer-callout"><b>Organizer workspace</b><span>Publish events, manage registrations and award credits after the event.</span><Link to="/organizer">Open organizer tools →</Link></div>
          )}

          {user.role === 'student' && (
            <div className="mw-qr-banner">
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div className="metric-icon violet"><ScanLine size={20} /></div>
                <div>
                  <b style={{ display: 'block', fontSize: 15 }}>Attended an event?</b>
                  <span style={{ fontSize: 13.5, color: 'var(--cc-muted)' }}>Scan the QR provided by your organizer to add verified participation to your profile.</span>
                </div>
              </div>
              <Link className="primary-btn" to="/scan-qr">{t('scanQr')} <ArrowUpRight size={16} /></Link>
            </div>
          )}
        </>
      )}

      <div className="section-heading">
        <div>
          <span className="eyebrow">{isCategoryView ? 'CATEGORY EVENTS' : 'TAILORED FOR YOU'}</span>
          <h2>{headingTitle}</h2>
        </div>
        <div className="tabs sliding-tabs" role="tablist">
          <span className="tab-glider" style={{ transform: `translateX(${tabIndex * 100}%)` }} aria-hidden="true" />
          <button role="tab" aria-selected={tab === 'future'} className={tab === 'future' ? 'active' : ''} onClick={() => setTab('future')}>
            {isCategoryView ? t('future') : 'Recommended'} <span className="tab-count">{futureList.length}</span>
          </button>
          <button className={tab === 'registered' ? 'active' : ''} onClick={() => setTab('registered')}>{t('registered')} <span className="tab-count">{registeredList.length}</span></button>
          <button className={tab === 'completed' ? 'active' : ''} onClick={() => setTab('completed')}>{t('completed')} <span className="tab-count">{completedList.length}</span></button>
        </div>
      </div>

      {!isCategoryView && tab === 'future' && user.role === 'student' && (
        <p style={{ margin: '-8px 0 18px', fontSize: 14, color: 'var(--cc-muted)' }}>
          Based on your preferences ({(user.interests || []).length ? user.interests.join(', ') : 'none selected yet — update in Profile'}) and past activity.
        </p>
      )}

      {loading ? <div className="empty-state">Loading events…</div> : filtered.length ? (
        <div key={`${categoryParam}-${tab}`} className="mw-dash-grid tab-panel-animate" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
          {filtered.map((e, i) => <EventCard key={e._id} event={e} registered={tab !== 'future'} registration={registrationFor(e._id)} delay={i * 55} />)}
        </div>
      ) : (
        <div className="empty-state">
          <div>✳</div>
          <h3>{t('noEvents')}</h3>
          <p>{tab === 'completed' ? 'Events appear here after you scan the event QR successfully and the organizer publishes the results.' : tab === 'registered' ? 'Explore events and register to see them here.' : 'No upcoming events in this view right now.'}</p>
        </div>
      )}
    </div>
  );
}
