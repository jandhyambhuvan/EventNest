import { Router } from 'express';
import { Notification, User } from '../models/index.js';
import { auth } from '../middleware/auth.js';
import { wrap } from '../utils/async.js';

const r = Router();
r.use(auth);

r.get('/', wrap(async (req, res) => {
  res.json({
    notifications: await Notification.find({ user: req.user.id })
      .populate('event', 'title')
      .sort({ createdAt: -1 })
      .limit(100)
  });
}));

r.get('/reminders/preferences', wrap(async (req, res) => {
  const user = await User.findById(req.user.id).select('reminderPreferences');
  const prefs = user?.reminderPreferences || { enabled: true, offsets: [1440, 30, 10, 5] };
  res.json({
    reminderPreferences: {
      enabled: prefs.enabled !== false,
      offsets: Array.isArray(prefs.offsets) && prefs.offsets.length ? prefs.offsets : [1440, 30, 10, 5]
    }
  });
}));

r.patch('/reminders/preferences', wrap(async (req, res) => {
  const enabled = typeof req.body?.enabled === 'boolean' ? req.body.enabled : true;
  let offsets = Array.isArray(req.body?.offsets) ? req.body.offsets : [1440, 30, 10, 5];
  offsets = [...new Set(
    offsets.map(n => Math.round(Number(n))).filter(n => Number.isFinite(n) && n >= 1 && n <= 10080)
  )].sort((a, b) => b - a);
  if (enabled && !offsets.length) {
    offsets = [1440, 30, 10, 5];
  }
  const user = await User.findByIdAndUpdate(
    req.user.id,
    { reminderPreferences: { enabled, offsets } },
    { new: true }
  ).select('reminderPreferences');
  res.json({
    message: enabled ? 'Reminder preferences saved.' : 'Reminders turned off.',
    reminderPreferences: user.reminderPreferences
  });
}));

r.patch('/:id/read', wrap(async (req, res) => {
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user.id }, { read: true }, { new: true });
  if (!n) return res.status(404).json({ message: 'Notification not found' });
  res.json({ notification: n });
}));

r.patch('/read-all', wrap(async (req, res) => {
  await Notification.updateMany({ user: req.user.id, read: false }, { read: true });
  res.json({ message: 'All notifications marked as read' });
}));

export default r;
