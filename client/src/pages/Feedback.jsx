import { useEffect, useState } from 'react';
import { Star, MessageSquareHeart, CheckCircle2 } from 'lucide-react';
import api from '../services/api';
import { useI18n } from '../context/I18nContext';

export default function Feedback() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState({});
  const [saving, setSaving] = useState('');
  const [message, setMessage] = useState('');
  const { t } = useI18n();

  const load = () => {
    setLoading(true);
    api.get('/events/feedback/mine')
      .then(r => {
        const list = r.data.items || [];
        setItems(list);
        const init = {};
        for (const it of list) {
          init[it.event._id] = {
            rating: it.feedback?.rating || 5,
            comment: it.feedback?.comment || ''
          };
        }
        setDrafts(init);
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  async function submitFeedback(eventId) {
    const draft = drafts[eventId] || { rating: 5, comment: '' };
    setSaving(eventId);
    setMessage('');
    try {
      await api.post(`/events/${eventId}/feedback`, draft);
      setMessage('Thank you! Your feedback has been saved.');
      load();
    } catch (e) {
      setMessage(e.response?.data?.message || 'Could not submit feedback');
    } finally {
      setSaving('');
    }
  }

  return (
    <div className="tracker-page">
      <div className="organizer-head">
        <div>
          <span className="eyebrow">{t('studentVoice')}</span>
          <h2>{t('eventFeedback')}</h2>
          <p>{t('eventFeedbackSub')}</p>
        </div>
      </div>

      {message && <div className="success message-box">{message}</div>}

      {loading ? (
        <div className="empty-state">Loading your participated events…</div>
      ) : !items.length ? (
        <div className="empty-state">
          <div><MessageSquareHeart size={32} /></div>
          <h3>No participated events yet</h3>
          <p>Once you scan in and participate in an event, it will appear here so you can leave feedback.</p>
        </div>
      ) : (
        <div className="event-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))' }}>
          {items.map(({ event, feedback, result, creditsAwarded }) => {
            const draft = drafts[event._id] || { rating: 5, comment: '' };
            return (
              <div className="table-panel" key={event._id} style={{ padding: 20, borderRadius: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <span className="eyebrow">{event.organizerName || event.type}</span>
                    <h3 style={{ margin: '4px 0' }}>{event.title}</h3>
                    <small style={{ color: 'var(--cc-muted)' }}>
                      {new Date(event.startsAt).toLocaleDateString()} · {result} · {creditsAwarded} pts
                    </small>
                  </div>
                  {feedback && (
                    <span className="status-pill verified-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <CheckCircle2 size={13} /> {t('submitted')}
                    </span>
                  )}
                </div>

                <div style={{ margin: '14px 0 8px', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{t('rating')}:</span>
                  {[1, 2, 3, 4, 5].map(star => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setDrafts(d => ({ ...d, [event._id]: { ...draft, rating: star } }))}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2 }}
                      aria-label={`Rate ${star} stars`}
                    >
                      <Star
                        size={20}
                        fill={star <= draft.rating ? '#f59e0b' : 'none'}
                        color={star <= draft.rating ? '#f59e0b' : '#94a3b8'}
                      />
                    </button>
                  ))}
                </div>

                <textarea
                  rows="3"
                  placeholder="Share what you liked or how this event could be improved…"
                  value={draft.comment}
                  onChange={e => setDrafts(d => ({ ...d, [event._id]: { ...draft, comment: e.target.value } }))}
                  style={{ width: '100%', borderRadius: 10, padding: 10, border: '1px solid var(--cc-border, #cbd5e1)', marginBottom: 12 }}
                />

                <button
                  className="primary-btn"
                  disabled={saving === event._id}
                  onClick={() => submitFeedback(event._id)}
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  {saving === event._id ? 'Saving…' : feedback ? t('updateFeedback') : t('submitFeedback')}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
