import { useEffect, useState } from 'react';
import { UserRound, Award, CheckCircle2, Save, Download, KeyRound, Phone } from 'lucide-react';
import { useI18n } from '../context/I18nContext';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const ALL_PREFERENCES = [
  'Coding', 'Technical', 'Enjoyment', 'Puzzles', 'Presentations',
  'Hackathons', 'AI & ML', 'Robotics', 'Design & UI/UX', 'Cultural',
  'Music & Dance', 'Sports', 'Debate & Speaking', 'Entrepreneurship', 'Workshops'
];

export default function Profile() {
  const { user, setUser } = useAuth();
  const { t } = useI18n();
  const [phone, setPhone] = useState(user?.phone || '');
  const [phoneMsg, setPhoneMsg] = useState('');
  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdErr, setPwdErr] = useState('');
  const [pwdBusy, setPwdBusy] = useState(false);
  const [interests, setInterests] = useState(user?.interests || []);
  const [branch, setBranch] = useState(user?.branch || user?.department || '');
  const [year, setYear] = useState(user?.year || 1);
  const [registrations, setRegistrations] = useState([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    setInterests(user?.interests || []);
    setBranch(user?.branch || user?.department || '');
    setYear(user?.year || 1);
    setPhone(user?.phone || '');
    if (user?.role === 'student') {
      api.get('/registrations/mine').then(r => setRegistrations(r.data.registrations || [])).catch(() => {});
    }
  }, [user]);

  const togglePref = (pref) => {
    setInterests(prev => prev.includes(pref) ? prev.filter(p => p !== pref) : [...prev, pref]);
  };

  async function savePreferences(e) {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const r = await api.patch('/auth/preferences', { interests, branch, year: Number(year) });
      setUser(r.data.user);
      setMessage('Preferences saved! Your personalized recommendations are updated.');
    } catch (err) {
      setMessage(err.response?.data?.message || 'Could not update preferences');
    } finally {
      setSaving(false);
    }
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

  async function savePhone(e) {
    e.preventDefault();
    setPhoneMsg('');
    try {
      const r = await api.patch('/auth/phone', { phone });
      setUser(r.data.user);
      setPhoneMsg(r.data.message);
    } catch (err) {
      setPhoneMsg(err.response?.data?.message || 'Could not update phone number');
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPwdMsg('');
    setPwdErr('');
    if (pwd.newPassword !== pwd.confirmPassword) {
      setPwdErr('New passwords do not match.');
      return;
    }
    setPwdBusy(true);
    try {
      const r = await api.post('/auth/change-password', {
        currentPassword: pwd.currentPassword,
        newPassword: pwd.newPassword
      });
      setPwdMsg(r.data.message);
      setPwd({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPwdErr(err.response?.data?.message || 'Could not change password');
    } finally {
      setPwdBusy(false);
    }
  }

  return (
    <div className="profile-page">
      <div className="organizer-head">
        <div>
          <span className="eyebrow">ACCOUNT & PREFERENCES</span>
          <h2>My Profile</h2>
          <p>Manage your account details, event preferences, and participation history.</p>
        </div>
      </div>

      <div className="metric-row" style={{ marginBottom: 24 }}>
        <div className="metric-card">
          <div className="metric-icon violet"><UserRound /></div>
          <div>
            <span>ACCOUNT</span>
            <b style={{ fontSize: 18 }}>{user?.name}</b>
            <small>{user?.email}</small>
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-icon green"><Award /></div>
          <div>
            <span>ROLE / ORGANIZATION</span>
            <b style={{ fontSize: 18, textTransform: 'capitalize' }}>{user?.role}</b>
            <small>{user?.department || user?.clubName || user?.studentId || 'Campus Member'}</small>
          </div>
        </div>
        {user?.role === 'student' && (
          <div className="metric-card">
            <div className="metric-icon orange"><CheckCircle2 /></div>
            <div>
              <span>TOTAL CREDITS</span>
              <b>{user?.credits ?? 0}</b>
              <small>{registrations.length} registered events</small>
            </div>
          </div>
        )}
      </div>

      {user?.role === 'student' && (
        <form className="create-form" onSubmit={savePreferences}>
          <div className="form-head">
            <div>
              <span className="eyebrow">PERSONALIZATION</span>
              <h3>Your Event Preferences</h3>
            </div>
          </div>
          {message && <div className="success message-box">{message}</div>}
          <div className="form-grid" style={{ marginBottom: 16 }}>
            <div>
              <label>Branch / Department</label>
              <input value={branch} onChange={e => setBranch(e.target.value)} placeholder="e.g. CSE, ECE, IT" />
            </div>
            <div>
              <label>Year of Study</label>
              <select value={year} onChange={e => setYear(e.target.value)}>
                {[1, 2, 3, 4, 5].map(y => <option key={y} value={y}>Year {y}</option>)}
              </select>
            </div>
          </div>
          <label style={{ display: 'block', marginBottom: 8, fontSize: 12, fontWeight: 700, color: 'var(--cc-muted)' }}>
            Select your favourable genres & event types (used for dashboard recommendations):
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
            {ALL_PREFERENCES.map(pref => {
              const active = interests.includes(pref);
              return (
                <button
                  type="button"
                  key={pref}
                  onClick={() => togglePref(pref)}
                  className={active ? 'filter-active' : 'outline-btn'}
                  style={{ borderRadius: 999, padding: '7px 14px', fontSize: 12, cursor: 'pointer' }}
                >
                  {active ? '✓ ' : '+ '}{pref}
                </button>
              );
            })}
          </div>
          <button className="primary-btn" disabled={saving}>
            <Save size={15} /> {saving ? 'Saving…' : 'Save preferences'}
          </button>
        </form>
      )}

      {user?.role === 'student' && (
        <div className="table-panel">
          <div className="panel-title">
            <div>
              <span className="eyebrow">HISTORY</span>
              <h3>Event Participation</h3>
            </div>
          </div>
          {registrations.length ? registrations.map(reg => (
            <div className="manage-event" key={reg._id}>
              <div className="manage-event-info">
                <b>{reg.event?.title || 'Event'}</b>
                <span>{reg.event?.startsAt ? new Date(reg.event.startsAt).toLocaleDateString() : ''} · {reg.creditsAwarded || 0} pts</span>
              </div>
              <span className={`status-pill ${['participated', 'success', 'verified', 'attended'].includes(reg.participationStatus) ? 'verified-pill' : ''}`}>
                {reg.participationStatus === 'success' ? 'Success' : ['participated', 'verified', 'attended'].includes(reg.participationStatus) ? 'Participated' : 'Registered'}
              </span>
              {reg.participationStatus === 'success' && reg.certificateIssued && (
                <button className="outline-btn" onClick={() => downloadCertificate(reg)}>
                  <Download size={13} /> Certificate
                </button>
              )}
            </div>
          )) : <p className="muted pad">No event registrations yet.</p>}
        </div>
      )}

      <form className="create-form" onSubmit={savePhone} style={{ marginTop: 20 }}>
        <div className="form-head">
          <div>
            <span className="eyebrow">RECOVERY</span>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Phone size={18} /> {t('phoneNumber')}</h3>
          </div>
        </div>
        {phoneMsg && <div className="success message-box">{phoneMsg}</div>}
        <div className="form-grid" style={{ marginBottom: 12 }}>
          <div>
            <label>{t('phoneNumber')} (used for Forgot Password OTP)</label>
            <input type="tel" required value={phone} onChange={e => setPhone(e.target.value)} placeholder="e.g. +919876543210" />
          </div>
        </div>
        <button className="primary-btn" type="submit"><Save size={15} /> Save Phone Number</button>
      </form>

      <form className="create-form" onSubmit={handleChangePassword} style={{ marginTop: 20 }}>
        <div className="form-head">
          <div>
            <span className="eyebrow">SECURITY</span>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><KeyRound size={18} /> {t('changePassword')}</h3>
          </div>
        </div>
        {pwdMsg && <div className="success message-box">{pwdMsg}</div>}
        {pwdErr && <div className="error" style={{ marginBottom: 12 }}>{pwdErr}</div>}
        <div className="form-grid" style={{ marginBottom: 14 }}>
          <div>
            <label>{t('currentPassword')}</label>
            <input type="password" required value={pwd.currentPassword} onChange={e => setPwd({ ...pwd, currentPassword: e.target.value })} />
          </div>
          <div>
            <label>{t('newPassword')}</label>
            <input type="password" required minLength={8} value={pwd.newPassword} onChange={e => setPwd({ ...pwd, newPassword: e.target.value })} />
          </div>
          <div>
            <label>{t('confirmNewPassword')}</label>
            <input type="password" required minLength={8} value={pwd.confirmPassword} onChange={e => setPwd({ ...pwd, confirmPassword: e.target.value })} />
          </div>
        </div>
        <button className="primary-btn" type="submit" disabled={pwdBusy}>
          <KeyRound size={15} /> {pwdBusy ? 'Updating…' : t('updatePassword')}
        </button>
      </form>
    </div>
  );
}