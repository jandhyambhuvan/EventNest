import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { CalendarDays, LayoutDashboard, LogOut, Bell, PlusCircle, GraduationCap, Building2, Users, ArrowUpRight, ScanLine, Globe, HelpCircle, BellRing, UserRound, BarChart3, MessageSquareHeart } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useCallback, useEffect, useState } from 'react';
import api from '../services/api';
import ThemeToggle from './ThemeToggle';

const ONBOARDING_STEPS = [
  { title: '1. Personalized Dashboard', body: 'See events tailored to your preferences and past attendance right on your dashboard.' },
  { title: '2. Browse by Category', body: 'Use Department Events, Club Events, and Other Events in the left menu to explore all events in each category.' },
  { title: '3. Reminders & Profile', body: 'Check the Reminders tab for 24h, 30m, 10m, and 5m alerts, and update your preferences anytime in Profile.' },
  { title: '4. Scan QR & Certificates', body: 'Check in at the venue via QR and download your verified PDF certificate after completion.' }
];

export default function Layout({ children }) {
  const { user, logout, setUser } = useAuth();
  const { lang, setLang, t } = useI18n();
  const nav = useNavigate();
  const location = useLocation();
  const [notifications, setNotifications] = useState([]);
  const [show, setShow] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileRegistrations, setProfileRegistrations] = useState([]);
  const [showGuide, setShowGuide] = useState(() => !localStorage.getItem('eventnest_onboarded'));
  const [guideStep, setGuideStep] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const [n, u] = await Promise.all([api.get('/notifications'), api.get('/auth/me')]);
      setNotifications(n.data.notifications || []);
      setUser(u.data.user);
    } catch {}
  }, [setUser]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 12000);
    return () => clearInterval(timer);
  }, [refresh]);

  const unread = notifications.filter(n => !n.read).length;

  async function read(n) {
    try {
      await api.patch(`/notifications/${n._id}/read`);
      setNotifications(a => a.map(x => x._id === n._id ? { ...x, read: true } : x));
    } catch {}
    setShow(false);
    const eventId = n.event?._id || n.event;
    if (user.role !== 'student') { nav('/organizer'); return; }
    if (n.category === 'registration' && /participation qr|qr code is ready/i.test(n.title || '')) { nav('/scan-qr'); return; }
    if (eventId) { nav(`/events/${eventId}`); return; }
    nav('/');
  }

  async function readAll() {
    try {
      await api.patch('/notifications/read-all');
      setNotifications(a => a.map(x => ({ ...x, read: true })));
    } catch {}
  }

  async function downloadCertificate(reg) {
    try {
      const r = await api.get(`/registrations/${reg._id}/certificate`, { responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(reg.event?.title || 'EventNest').replace(/[^a-z0-9]+/gi, '-')}-certificate.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      alert(e.response?.data?.message || 'Certificate is not available yet');
    }
  }

  const closeGuide = () => {
    setShowGuide(false);
    localStorage.setItem('eventnest_onboarded', '1');
  };

  const roleLabel = user.role === 'student' ? t('studentRole') : user.role === 'department' ? t('departmentRole') : user.role === 'admin' ? t('adminRole') : t('clubRole');
  const organization = user.role === 'department' ? (user.department || 'Department') : user.role === 'club' ? (user.clubName || 'Club') : user.role === 'admin' ? 'Administrator' : 'Student account';
  const isCategory = (cat) => location.pathname === '/events' && new URLSearchParams(location.search).get('category') === cat;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand brand-home" onClick={() => nav('/')} title="Go to main dashboard">
          <div className="brand-icon"><GraduationCap /></div>
          <span>Event<span className="brand-accent">Nest</span></span>
        </button>

        <div className="side-label">{user.role === 'student' ? t('workspace') : t('orgWorkspace')}</div>
        <NavLink to="/" end className="nav-item"><LayoutDashboard size={18} /> {user.role === 'student' ? t('dashboard') : t('overview')}</NavLink>

        {user.role === 'student' && (
          <>
            <div className="side-label" style={{ marginTop: 14 }}>{t('eventCategories')}</div>
            <NavLink to="/events?category=department" className={() => `nav-item ${isCategory('department') ? 'active' : ''}`}><Building2 size={18} /> {t('deptEvents')}</NavLink>
            <NavLink to="/events?category=club" className={() => `nav-item ${isCategory('club') ? 'active' : ''}`}><Users size={18} /> {t('clubEvents')}</NavLink>
            <NavLink to="/events?category=other" className={() => `nav-item ${isCategory('other') ? 'active' : ''}`}><CalendarDays size={18} /> {t('otherEvents')}</NavLink>
            <div className="side-label" style={{ marginTop: 14 }}>{t('tools')}</div>
            <NavLink to="/scan-qr" className="nav-item"><ScanLine size={18} /> {t('scanQr')}</NavLink>
            <NavLink to="/feedback" className="nav-item"><MessageSquareHeart size={18} /> {t('feedback')}</NavLink>
            <NavLink to="/reminders" className="nav-item"><BellRing size={18} /> {t('reminders')}</NavLink>
            <NavLink to="/profile" className="nav-item"><UserRound size={18} /> {t('profile')}</NavLink>
          </>
        )}

        {user.role !== 'student' && (
          <>
            <NavLink to="/organizer" className="nav-item"><PlusCircle size={18} /> {t('manageEvents')}</NavLink>
            <NavLink to="/performance-tracker" className="nav-item"><BarChart3 size={18} /> {t('performanceTracker')}</NavLink>
            <NavLink to="/reminders" className="nav-item"><BellRing size={18} /> {t('reminders')}</NavLink>
            <NavLink to="/profile" className="nav-item"><UserRound size={18} /> {t('profile')}</NavLink>
          </>
        )}

        <div className="side-bottom">
          <div className="user-card">
            <div className="avatar">{user.name?.[0]?.toUpperCase()}</div>
            <div className="user-meta"><b>{user.name}</b><span>{organization}</span></div>
            <button className="icon-button" title="Sign out" onClick={() => { logout(); nav('/login'); }}><LogOut size={17} /></button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <span className="eyebrow">{t('campusActivities')}</span>
            <h1>{t('goodDay')}, {user.name?.split(' ')[0]} <span>✦</span></h1>
          </div>
          <div className="top-actions" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Globe size={16} />
              <select value={lang} onChange={e => setLang(e.target.value)} aria-label="Language" style={{ padding: '4px 6px', borderRadius: 6, border: '1px solid #ccc' }}>
                <option value="en">English</option>
                <option value="te">తెలుగు</option>
                <option value="hi">हिंदी</option>
              </select>
            </div>
            <button className="icon-button" title={t('onboarding')} onClick={() => { setGuideStep(0); setShowGuide(true); }} aria-label="Replay onboarding"><HelpCircle size={18} /></button>
            <ThemeToggle compact />
            <button className="icon-button notification-button" onClick={() => { setShow(!show); setProfileOpen(false); }} aria-label="Notifications">
              <Bell size={19} />{unread > 0 && <i>{unread}</i>}
            </button>
            <div className="role-chip">{roleLabel} {t('portal')}</div>
          </div>

          {show && (
            <div className="notification-pop">
              <div className="pop-head"><b>{t('notifications')}</b><span>{unread} {t('unread')}</span>{unread > 0 && <button className="mark-read" onClick={readAll}>{t('markAllRead')}</button>}</div>
              {notifications.length ? notifications.slice(0, 30).map(n => (
                <button key={n._id} className={`notice ${n.read ? '' : 'unread'}`} onClick={() => read(n)}>
                  <b>{n.title}</b><span>{n.message}</span><small>{new Date(n.createdAt).toLocaleString()}</small>
                </button>
              )) : <p className="muted pad">{t('allCaughtUp')}</p>}
            </div>
          )}
        </header>

        <section className="page-content">{children}</section>
      </main>

      {showGuide && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}>
          <div style={{ background: 'var(--surface, #fff)', color: 'var(--text, #111)', padding: 24, borderRadius: 12, maxWidth: 420, width: '100%' }}>
            <h3 style={{ marginTop: 0 }}>{ONBOARDING_STEPS[guideStep].title}</h3>
            <p>{ONBOARDING_STEPS[guideStep].body}</p>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 20 }}>
              <button className="subtle-btn" onClick={closeGuide}>{t('skip')}</button>
              {guideStep < ONBOARDING_STEPS.length - 1 ? (
                <button className="primary-btn" onClick={() => setGuideStep(s => s + 1)}>{t('next')}</button>
              ) : (
                <button className="primary-btn" onClick={closeGuide}>{t('getStarted')}</button>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="profile-dock">
        <button className="profile-dock-button" onClick={async () => {
          const next = !profileOpen;
          setProfileOpen(next);
          setShow(false);
          if (next && user.role === 'student') {
            try {
              const r = await api.get('/registrations/mine');
              setProfileRegistrations(r.data.registrations || []);
            } catch {}
          }
        }} aria-label="View my profile">
          <span className="avatar">{user.name?.[0]?.toUpperCase()}</span><span>{t('myProfile')}</span><ArrowUpRight size={15} />
        </button>
      </div>

      {profileOpen && (
        <div className="profile-card">
          <div className="profile-card-head">
            <div className="avatar profile-avatar">{user.name?.[0]?.toUpperCase()}</div>
            <div><b>{user.name}</b><span>{roleLabel} account</span></div>
            <button className="subtle-btn" onClick={() => setProfileOpen(false)}>{t('close')}</button>
          </div>
          <div className="profile-details">
            <div><span>Full name</span><b>{user.name || '—'}</b></div>
            <div><span>Email address</span><b>{user.email || '—'}</b></div>
            <div><span>Account type</span><b>{roleLabel}</b></div>
            {user.studentId && <div><span>Student ID</span><b>{user.studentId}</b></div>}
            {user.department && <div><span>Department</span><b>{user.department}</b></div>}
            {user.clubName && <div><span>Club</span><b>{user.clubName}</b></div>}
            {user.role === 'student' && (
              <>
                <div><span>Credit points</span><b>{user.credits ?? 0}</b></div>
                <div className="profile-event-history">
                  <span>Event participation</span>
                  {profileRegistrations.length ? profileRegistrations.slice(0, 5).map(reg => (
                    <div className="profile-history-item" key={reg._id}>
                      <b>{reg.event?.title || 'Event'}</b>
                      <small className={['verified', 'attended', 'participated', 'success'].includes(reg.participationStatus) ? 'verified-text' : ''}>
                        {reg.participationStatus === 'success' ? 'Success · Certificate ready' : ['verified', 'attended', 'participated'].includes(reg.participationStatus) ? 'Participated · Awaiting results' : reg.certificateIssued ? 'Result published' : 'Registered'}
                      </small>
                      {reg.participationStatus === 'success' && reg.certificateIssued && (
                        <button className="profile-certificate-btn" onClick={() => downloadCertificate(reg)}>Download certificate ↓</button>
                      )}
                    </div>
                  )) : <small>No registered events yet.</small>}
                </div>
              </>
            )}
          </div>
          <button className="outline-btn" style={{ width: '100%', justifyContent: 'center', marginBottom: 8 }} onClick={() => { setProfileOpen(false); nav('/profile'); }}>{t('openFullProfile')}</button>
          <button className="profile-logout" onClick={() => { logout(); nav('/login'); }}><LogOut size={15} /> {t('signOut')}</button>
        </div>
      )}
    </div>
  );
}
