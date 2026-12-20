import { Event, Registration, User } from '../models/index.js';
import { notifyAllActiveUsers, notifyUsers } from './notify.js';

async function filterEnabled(userIds) {
  if (!userIds.length) return [];
  const users = await User.find({ _id: { $in: userIds }, 'reminderPreferences.enabled': { $ne: false } }).select('_id');
  return users.map(u => u._id);
}

export function startDeadlineReminders() {
  let running = false;
  const check = async () => {
    if (running) return;
    running = true;
    try {
      const now = new Date();
      const oneHour = new Date(now.getTime() + 60 * 60 * 1000);
      const oneDay = new Date(now.getTime() + 24 * 60 * 60 * 1000);

      // Registration deadline reminders
      const within24h = await Event.find({
        status: 'published',
        registrationDeadline: { $gt: oneHour, $lte: oneDay },
        deadlineReminder24hSentAt: { $exists: false }
      });
      for (const event of within24h) {
        const activeIds = await User.find({ isActive: true, 'reminderPreferences.enabled': { $ne: false } }).distinct('_id');
        if (activeIds.length) {
          await notifyUsers(activeIds, {
            event: event._id,
            title: 'Registration deadline approaching',
            message: `Registration for "${event.title}" closes within 24 hours (${new Date(event.registrationDeadline).toLocaleString()}).`,
            category: 'deadline'
          });
        }
        event.deadlineReminder24hSentAt = new Date();
        await event.save();
      }

      const within1h = await Event.find({
        status: 'published',
        registrationDeadline: { $gt: now, $lte: oneHour },
        deadlineReminder1hSentAt: { $exists: false }
      });
      for (const event of within1h) {
        const activeIds = await User.find({ isActive: true, 'reminderPreferences.enabled': { $ne: false } }).distinct('_id');
        if (activeIds.length) {
          await notifyUsers(activeIds, {
            event: event._id,
            title: 'Registration closes in 1 hour',
            message: `Registration for "${event.title}" closes at ${new Date(event.registrationDeadline).toLocaleString()}.`,
            category: 'deadline'
          });
        }
        event.deadlineReminder1hSentAt = new Date();
        await event.save();
      }

      // Event START reminders: 24 hours, 30 minutes, 10 minutes, 5 minutes before startsAt
      const windows = [
        { key: 'startReminder24hSentAt', label: '24 hours', ms: 24 * 60 * 60 * 1000, prevMs: 30 * 60 * 1000 },
        { key: 'startReminder30mSentAt', label: '30 minutes', ms: 30 * 60 * 1000, prevMs: 10 * 60 * 1000 },
        { key: 'startReminder10mSentAt', label: '10 minutes', ms: 10 * 60 * 1000, prevMs: 5 * 60 * 1000 },
        { key: 'startReminder5mSentAt', label: '5 minutes', ms: 5 * 60 * 1000, prevMs: 0 }
      ];

      for (const w of windows) {
        const lower = new Date(now.getTime() + w.prevMs);
        const upper = new Date(now.getTime() + w.ms);
        const query = {
          status: 'published',
          startsAt: { $gt: lower, $lte: upper },
          [w.key]: { $exists: false }
        };
        const events = await Event.find(query);
        for (const event of events) {
          const regs = await Registration.find({ event: event._id, status: 'registered' }).distinct('student');
          const recipients = await filterEnabled([...new Set([...regs.map(String), String(event.organizer)])]);
          if (recipients.length) {
            await notifyUsers(recipients, {
              event: event._id,
              title: `Event starts in ${w.label}`,
              message: `"${event.title}" at ${event.venue} starts in ${w.label} (${new Date(event.startsAt).toLocaleTimeString()}).`,
              category: 'deadline'
            });
          }
          event[w.key] = new Date();
          await event.save();
        }
      }
    } catch (error) {
      console.error('Reminder check failed:', error.message);
    } finally {
      running = false;
    }
  };
  check();
  const timer = setInterval(check, 60 * 1000);
  timer.unref?.();
}
