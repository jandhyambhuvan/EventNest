import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { CalendarDays, MapPin, Star, ArrowLeft, CheckCircle2, Users, Plus, Trash2, XCircle } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function EventDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const [event, setEvent] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [existing, setExisting] = useState(null);
  const [teamName, setTeamName] = useState('');
  const [teamLead, setTeamLead] = useState({ name: '', studentId: '' });
  const [teamMembers, setTeamMembers] = useState([]);

  const loadData = () => {
    Promise.all([
      api.get('/events'),
      api.get('/registrations/mine').catch(() => ({ data: { registrations: [] } }))
    ]).then(([r, m]) => {
      const ev = (r.data.events || []).find(e => e._id === id) || null;
      setEvent(ev);
      setExisting((m.data.registrations || []).find(x => x.event?._id === id) || null);
      if (ev && ev.registrationMode === 'team') {
        setTeamLead(prev => ({
          name: prev.name || user?.name || '',
          studentId: prev.studentId || user?.studentId || ''
        }));
        if (teamMembers.length === 0) {
          const needed = Math.max(1, (Number(ev.teamSizeMin) || 2) - 1);
          setTeamMembers(Array.from({ length: needed }, () => ({ name: '', studentId: '' })));
        }
      }
    });
  };

  useEffect(() => { loadData(); }, [id]);

  const isTeam = event?.registrationMode === 'team';
  const minTeam = Math.max(2, Number(event?.teamSizeMin) || 2);
  const maxTeam = Math.max(minTeam, Number(event?.teamSizeMax) || minTeam);
  const leadValid = !isTeam || (teamLead.name.trim().length > 0 && teamLead.studentId.trim().length > 0);
  const filledMembers = teamMembers.filter(m => m.name.trim().length > 0 && m.studentId.trim().length > 0);
  const totalTeamSize = (leadValid ? 1 : 0) + filledMembers.length;
  const teamValid = !isTeam || (teamName.trim().length > 0 && leadValid && totalTeamSize >= minTeam && totalTeamSize <= maxTeam);

  const hasLimit = event?.capacity > 0;
  const remaining = event ? (typeof event.remainingSlots === 'number' ? event.remainingSlots : (hasLimit ? Math.max(0, event.capacity - (event.registeredCount || 0)) : null)) : null;

  function updateMember(idx, field, value) {
    setTeamMembers(prev => prev.map((m, i) => i === idx ? { ...m, [field]: value } : m));
  }
  function addMember() {
    if (1 + teamMembers.length < maxTeam) {
      setTeamMembers(prev => [...prev, { name: '', studentId: '' }]);
    }
  }
  function removeMember(idx) {
    if (teamMembers.length > minTeam - 1) {
      setTeamMembers(prev => prev.filter((_, i) => i !== idx));
    }
  }

  async function register() {
    setError('');
    setSuccess('');
    if (isTeam && !teamValid) {
      setError(`Team event requires a team name, Team Lead (Name & Roll No.), and at least ${minTeam - 1} team member(s) with Name & Roll No. (minimum team size: ${minTeam}).`);
      return;
    }
    setBusy(true);
    try {
      const payload = isTeam
        ? { teamName: teamName.trim(), teamLead: { name: teamLead.name.trim(), studentId: teamLead.studentId.trim() }, teamMembers: filledMembers }
        : {};
      const r = await api.post(`/registrations/${id}`, payload);
      if (r.data.requiresPayment) {
        if (!window.Razorpay) {
          setError('Payment checkout could not load. Refresh and try again.');
          return;
        }
        const options = {
          key: r.data.order.keyId,
          amount: r.data.order.amount,
          currency: r.data.order.currency,
          name: 'EventNest',
          description: event.title,
          order_id: r.data.order.id,
          handler: async response => {
            try {
              await api.post('/registrations/payment/verify', { ...response, registrationId: r.data.registrationId });
              setSuccess('Payment successful. Your registration is confirmed.');
              loadData();
            } catch (e) {
              setError(e.response?.data?.message || 'Could not verify payment. Contact the event organizer before paying again.');
            }
          },
          modal: { ondismiss: () => setError('Payment was not completed. Your seat is not confirmed.') }
        };
        new window.Razorpay(options).open();
      } else {
        setSuccess('You are successfully registered for this event.');
        loadData();
      }
    } catch (e) {
      setError(e.response?.data?.message || 'Registration failed');
    } finally {
      setBusy(false);
    }
  }

  async function cancelRegistration() {
    if (!window.confirm(`Cancel your registration for "${event.title}"?`)) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const r = await api.delete(`/registrations/${id}`);
      setSuccess(r.data.message || 'Registration cancelled.');
      setExisting(null);
      loadData();
    } catch (e) {
      setError(e.response?.data?.message || 'Could not cancel registration');
    } finally {
      setBusy(false);
    }
  }

  if (!event) return <div className="empty-state">Event not found or no longer available.</div>;

  const canCancel = existing && !['participated', 'success', 'verified', 'attended'].includes(existing.participationStatus) && new Date(event.startsAt) > new Date();

  return (
    <div className="detail-wrap">
      <button className="back-link" onClick={() => nav(-1)}><ArrowLeft size={17} /> Back to events</button>
      <div className={`detail-hero ${event.type}`}>
        <span className="event-type">{event.type === 'club' ? 'CLUB EVENT' : event.type === 'other' ? 'OTHER EVENT' : 'DEPARTMENT EVENT'}</span>
        <div className="detail-shape">✦</div>
        <h2>{event.title}</h2>
        <p>Organized by {event.organizerName || event.organizer?.name || 'Campus team'}</p>
      </div>
      <div className="detail-columns">
        <div className="detail-main">
          <span className="eyebrow">ABOUT THIS EVENT</span>
          <h3>Be part of the experience.</h3>
          <p>{event.description}</p>
          <div className="detail-facts">
            <div><CalendarDays /><span><b>Date & time</b>{new Date(event.startsAt).toLocaleString()}</span></div>
            <div><MapPin /><span><b>Venue</b>{event.venue}</span></div>
            <div><Star /><span><b>Credits</b>{event.baseCredits} base credits (final points depend on performance)</span></div>
            <div>
              <Users />
              <span>
                <b>Participation & Slots</b>
                {isTeam ? `Team event (${minTeam}–${maxTeam} members)` : 'Individual event'}
                {hasLimit ? ` · ${remaining === 0 ? 'Event full (0 slots left)' : `${remaining} of ${event.capacity} slots remaining`}` : ' · Unlimited slots'}
              </span>
            </div>
          </div>

          {existing && isTeam && (existing.teamName || existing.teamLead || (existing.teamMembers || []).length > 0) && (
            <div className="table-panel" style={{ marginTop: 22 }}>
              <span className="eyebrow">YOUR REGISTERED TEAM</span>
              <h3 style={{ margin: '6px 0 12px' }}>{existing.teamName || 'Team Details'}</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="manage-event">
                  <div className="manage-event-info">
                    <b>Team Lead: {existing.teamLead?.name || user.name}</b>
                    <span>Roll No.: {existing.teamLead?.studentId || user.studentId || '—'}</span>
                  </div>
                </div>
                {(existing.teamMembers || []).map((m, i) => (
                  <div className="manage-event" key={i}>
                    <div className="manage-event-info">
                      <b>Member #{i + 2}: {m.name}</b>
                      <span>Roll No.: {m.studentId || '—'}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <aside className="register-panel">
          <span className="eyebrow">EVENT REGISTRATION</span>
          <div className="price-large">{event.fee > 0 ? `₹${event.fee}` : 'Free'} <small>{event.fee > 0 ? 'per participant' : 'no registration fee'}</small></div>
          {hasLimit && (
            <div className={`slot-badge large ${remaining === 0 ? 'full' : remaining <= 5 ? 'low' : ''}`}>
              {remaining === 0 ? 'No slots remaining (Full)' : `${remaining} / ${event.capacity} slots left`}
            </div>
          )}
          <p>Secure your place and take part in this campus activity.</p>
          {error && <div className="error">{error}</div>}
          {success && <div className="success"><CheckCircle2 size={17} /> {success}</div>}

          {user.role === 'student' ? existing ? (
            <>
              <div className="registered-detail-state">
                <CheckCircle2 size={18} />
                <div>
                  <b>{['verified', 'attended', 'participated', 'success'].includes(existing.participationStatus) ? 'Participated' : 'Registered'}</b>
                  <span>
                    {existing.participationStatus === 'success'
                      ? 'Your participation is successful and your certificate is ready.'
                      : ['verified', 'attended', 'participated'].includes(existing.participationStatus)
                        ? 'Your participation is recorded; certificate will be available after organizer grading.'
                        : existing.teamName
                          ? `Confirmed for Team "${existing.teamName}".`
                          : 'You already have a confirmed registration for this event.'}
                  </span>
                </div>
              </div>
              {canCancel && (
                <button className="danger-btn full" onClick={cancelRegistration} disabled={busy} style={{ marginTop: 12 }}>
                  <XCircle size={16} /> {busy ? 'Cancelling…' : 'Cancel registration'}
                </button>
              )}
            </>
          ) : (
            <>
              {isTeam && (
                <div className="team-reg-box">
                  <h4>Team Registration (Min {minTeam}, Max {maxTeam})</h4>
                  <label>Team Name *</label>
                  <input value={teamName} onChange={e => setTeamName(e.target.value)} placeholder="Enter team name" />

                  <label style={{ marginTop: 6 }}>Team Lead (Member #1) *</label>
                  <div className="team-member-row" style={{ gridTemplateColumns: '1.2fr 1fr' }}>
                    <input value={teamLead.name} onChange={e => setTeamLead(p => ({ ...p, name: e.target.value }))} placeholder="Lead full name *" />
                    <input value={teamLead.studentId} onChange={e => setTeamLead(p => ({ ...p, studentId: e.target.value }))} placeholder="Lead Roll No. *" />
                  </div>

                  <label style={{ marginTop: 6 }}>Team Members (Name & Roll No.) *</label>
                  <small className="muted">Add {minTeam - 1} to {maxTeam - 1} additional member(s). Both Name and Roll No. are required.</small>
                  {teamMembers.map((m, idx) => (
                    <div key={idx} className="team-member-row">
                      <input value={m.name} onChange={e => updateMember(idx, 'name', e.target.value)} placeholder={`Member #${idx + 2} name *`} />
                      <input value={m.studentId} onChange={e => updateMember(idx, 'studentId', e.target.value)} placeholder="Roll No. *" />
                      {teamMembers.length > minTeam - 1 && (
                        <button type="button" className="icon-button" onClick={() => removeMember(idx)} title="Remove member"><Trash2 size={15} /></button>
                      )}
                    </div>
                  ))}
                  {1 + teamMembers.length < maxTeam && (
                    <button type="button" className="outline-btn" onClick={addMember} style={{ marginTop: 6 }}>
                      <Plus size={14} /> Add team member
                    </button>
                  )}
                  <div className={`team-size-indicator ${totalTeamSize >= minTeam ? 'ok' : 'warn'}`}>
                    Complete members: {totalTeamSize} / {minTeam} minimum required
                  </div>
                </div>
              )}
              <button className="primary-btn full" onClick={register} disabled={busy || remaining === 0 || (isTeam && !teamValid)}>
                {busy ? 'Processing…' : remaining === 0 ? 'Event Full' : 'Register now'}
              </button>
            </>
          ) : <p className="muted">Only student accounts can register for events.</p>}
          <small>Payments, when required, are processed through Razorpay checkout.</small>
        </aside>
      </div>
    </div>
  );
}
