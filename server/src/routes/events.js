import { Router } from 'express';
import { z } from 'zod';
import PDFDocument from 'pdfkit';
import { Event, Registration, User, Feedback } from '../models/index.js';
import { auth, allow } from '../middleware/auth.js';
import { wrap } from '../utils/async.js';
import { notifyEveryoneExcept, notifyUsers } from '../utils/notify.js';

const r = Router();
r.use(auth);

const schema = z.object({
  title: z.string().min(3),
  description: z.string().min(5),
  type: z.enum(['club', 'department', 'other']),
  tags: z.array(z.string()).optional().default([]),
  venue: z.string().min(2),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  registrationDeadline: z.string().datetime().optional().or(z.literal('')),
  capacity: z.coerce.number().int().min(0).default(0),
  registrationMode: z.enum(['individual', 'team']).optional().default('individual'),
  teamSizeMin: z.coerce.number().int().min(1).max(10).optional().default(1),
  teamSizeMax: z.coerce.number().int().min(1).max(10).optional().default(1),
  fee: z.coerce.number().min(0).default(0),
  baseCredits: z.coerce.number().min(0).default(1),
  imageUrl: z.string().url().optional().or(z.literal(''))
});

async function attachSlotCounts(events) {
  if (!events.length) return [];
  const ids = events.map(e => e._id);
  const counts = await Registration.aggregate([
    { $match: { event: { $in: ids }, status: 'registered' } },
    {
      $group: {
        _id: '$event',
        count: { $sum: 1 },
        attended: {
          $sum: {
            $cond: [{ $in: ['$participationStatus', ['participated', 'success', 'verified', 'attended']] }, 1, 0]
          }
        }
      }
    }
  ]);
  const countMap = new Map(counts.map(c => [String(c._id), c]));
  return events.map(e => {
    const obj = typeof e.toObject === 'function' ? e.toObject() : { ...e };
    const stat = countMap.get(String(obj._id)) || { count: 0, attended: 0 };
    const registeredCount = stat.count;
    const attendedCount = stat.attended;
    const attendanceRate = registeredCount > 0 ? Math.round((attendedCount / registeredCount) * 100) : 0;
    const remainingSlots = obj.capacity > 0 ? Math.max(0, obj.capacity - registeredCount) : null;
    return { ...obj, registeredCount, attendedCount, attendanceRate, remainingSlots };
  });
}

r.get('/', wrap(async (req, res) => {
  const { type, scope } = req.query;
  let filter = { status: 'published' };
  if (type && ['club', 'department', 'other'].includes(type)) filter.type = type;
  if (scope === 'registered') {
    const ids = await Registration.find({ student: req.user.id, status: 'registered' }).distinct('event');
    filter = { _id: { $in: ids } };
  }
  const events = await Event.find(filter).populate('organizer', 'name clubName department').sort({ startsAt: 1 });
  res.json({ events: await attachSlotCounts(events) });
}));

// Feedback tab: list events the student has participated in + their existing feedback
r.get('/feedback/mine', allow('student'), wrap(async (req, res) => {
  const regs = await Registration.find({
    student: req.user.id,
    status: 'registered',
    participationStatus: { $in: ['participated', 'success', 'verified', 'attended'] }
  }).populate('event');
  const feedbacks = await Feedback.find({ student: req.user.id });
  const fbMap = new Map(feedbacks.map(f => [String(f.event), f]));
  const items = regs
    .filter(reg => reg.event)
    .map(reg => ({
      registrationId: reg._id,
      event: reg.event,
      participationStatus: reg.participationStatus,
      result: reg.result,
      creditsAwarded: reg.creditsAwarded,
      feedback: fbMap.get(String(reg.event._id)) || null
    }));
  res.json({ items });
}));

// Submit or update student feedback for an event
r.post('/:id/feedback', allow('student'), wrap(async (req, res) => {
  const rating = Number(req.body.rating);
  const comment = String(req.body.comment || '').trim();
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ message: 'Rating must be between 1 and 5' });
  }
  const reg = await Registration.findOne({
    event: req.params.id,
    student: req.user.id,
    status: 'registered',
    participationStatus: { $in: ['participated', 'success', 'verified', 'attended'] }
  });
  if (!reg) {
    return res.status(403).json({ message: 'You can only submit feedback for events you participated in' });
  }
  const feedback = await Feedback.findOneAndUpdate(
    { event: req.params.id, student: req.user.id },
    { rating, comment },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  const event = await Event.findById(req.params.id).select('title organizer');
  if (event?.organizer) {
    await notifyUsers([event.organizer], {
      event: event._id,
      title: 'New student feedback',
      message: `${req.user.name} rated "${event.title}" ${rating}/5${comment ? `: "${comment}"` : '.'}`,
      category: 'event'
    });
  }
  res.json({ message: 'Feedback saved successfully and sent to the event manager', feedback });
}));

// Feedback received by the respective event manager (organizer)
r.get('/feedback/received', allow('club', 'department', 'admin'), wrap(async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { organizer: req.user.id };
  const myEvents = await Event.find(filter).select('_id title type startsAt');
  const eventIds = myEvents.map(e => e._id);
  const feedbacks = await Feedback.find({ event: { $in: eventIds } })
    .populate('event', 'title type startsAt organizerName')
    .populate('student', 'name studentId department')
    .sort({ updatedAt: -1 });
  const total = feedbacks.length;
  const avgRating = total ? Number((feedbacks.reduce((sum, f) => sum + (f.rating || 0), 0) / total).toFixed(1)) : 0;
  res.json({ feedbacks, summary: { total, avgRating } });
}));

// Personalized recommendations based on student interests, branch, and past attendance
r.get('/recommendations', allow('student'), wrap(async (req, res) => {
  const user = await User.findById(req.user.id).select('interests branch department year');
  const interests = (user?.interests || []).map(s => s.toLowerCase());
  const pastRegs = await Registration.find({ student: req.user.id, status: 'registered' }).populate('event');
  const registeredEventIds = new Set(pastRegs.map(x => String(x.event?._id || '')));

  const pastKeywords = new Set();
  const pastTypes = new Set();
  for (const reg of pastRegs) {
    if (reg.event) {
      pastTypes.add(reg.event.type);
      (reg.event.tags || []).forEach(t => pastKeywords.add(t.toLowerCase()));
      (reg.event.title || '').toLowerCase().split(/\W+/).filter(w => w.length > 3).forEach(w => pastKeywords.add(w));
    }
  }

  const upcoming = await Event.find({ status: 'published', startsAt: { $gt: new Date() } })
    .populate('organizer', 'name clubName department')
    .sort({ startsAt: 1 });

  const withSlots = await attachSlotCounts(upcoming);

  const scored = withSlots
    .filter(e => !registeredEventIds.has(String(e._id)))
    .map(e => {
      let score = 0;
      const reasons = [];
      const text = `${e.title} ${e.description} ${(e.tags || []).join(' ')}`.toLowerCase();

      for (const pref of interests) {
        if (text.includes(pref) || (e.tags || []).some(t => t.toLowerCase() === pref)) {
          score += 5;
          reasons.push(`Matches "${pref}"`);
        }
      }
      if (pastTypes.has(e.type)) {
        score += 2;
        reasons.push(`Similar ${e.type} event`);
      }
      for (const kw of pastKeywords) {
        if (text.includes(kw)) score += 1;
      }
      if (user?.department && e.organizerName && e.organizerName.toLowerCase().includes(user.department.toLowerCase())) {
        score += 2;
        reasons.push('Your department');
      }
      return { ...e, matchScore: score, matchReasons: [...new Set(reasons)].slice(0, 2) };
    })
    .sort((a, b) => b.matchScore - a.matchScore || new Date(a.startsAt) - new Date(b.startsAt));

  res.json({ recommendations: scored });
}));

// Student performance tracker & top performers stats for faculty/organizers
r.get('/performance-tracker', allow('club', 'department', 'admin'), wrap(async (req, res) => {
  const myEvents = req.user.role === 'admin'
    ? await Event.find().select('_id title type startsAt capacity status')
    : await Event.find({ organizer: req.user.id }).select('_id title type startsAt capacity status');
  const eventIds = myEvents.map(e => e._id);

  const regs = await Registration.find({ event: { $in: eventIds }, status: 'registered' })
    .populate('student', 'name email studentId department branch year credits')
    .populate('event', 'title type baseCredits');

  const studentMap = new Map();
  let totalAttended = 0;
  let totalWins = 0;

  for (const reg of regs) {
    if (!reg.student) continue;
    const sid = String(reg.student._id);
    if (!studentMap.has(sid)) {
      studentMap.set(sid, {
        _id: sid,
        name: reg.student.name,
        email: reg.student.email,
        studentId: reg.student.studentId || '—',
        department: reg.student.department || reg.student.branch || '—',
        totalCredits: reg.student.credits || 0,
        registeredEvents: 0,
        attendedEvents: 0,
        wins: 0,
        eventPoints: 0,
        events: []
      });
    }
    const entry = studentMap.get(sid);
    entry.registeredEvents += 1;
    const attended = ['participated', 'success', 'verified', 'attended'].includes(reg.participationStatus);
    if (attended) {
      entry.attendedEvents += 1;
      totalAttended += 1;
    }
    if (['first', 'second', 'third', 'winner'].includes(reg.result)) {
      entry.wins += 1;
      totalWins += 1;
    }
    entry.eventPoints += reg.creditsAwarded || 0;
    entry.events.push({
      title: reg.event?.title || 'Event',
      status: reg.participationStatus,
      result: reg.result,
      credits: reg.creditsAwarded || 0
    });
  }

  const students = [...studentMap.values()].sort(
    (a, b) => b.eventPoints - a.eventPoints || b.wins - a.wins || b.attendedEvents - a.attendedEvents
  );

  const topPerformers = students.slice(0, 5);
  const eventStats = myEvents.map(ev => {
    const evRegs = regs.filter(rg => String(rg.event?._id) === String(ev._id));
    const attended = evRegs.filter(rg => ['participated', 'success', 'verified', 'attended'].includes(rg.participationStatus)).length;
    return {
      _id: ev._id,
      title: ev.title,
      type: ev.type,
      status: ev.status,
      registered: evRegs.length,
      attended,
      attendanceRate: evRegs.length ? Math.round((attended / evRegs.length) * 100) : 0,
      capacity: ev.capacity
    };
  });

  // Department distribution for extra visualization
  const deptCounts = new Map();
  for (const s of students) {
    deptCounts.set(s.department, (deptCounts.get(s.department) || 0) + 1);
  }
  const departmentBreakdown = [...deptCounts.entries()]
    .map(([department, count]) => ({ department, count }))
    .sort((a, b) => b.count - a.count);

  res.json({
    summary: {
      totalEvents: myEvents.length,
      totalRegistrations: regs.length,
      totalAttended,
      totalWins,
      uniqueStudents: students.length
    },
    topPerformers,
    students,
    eventStats,
    departmentBreakdown
  });
}));

r.post('/', allow('club', 'department', 'admin'), wrap(async (req, res) => {
  const d = schema.parse(req.body);
  if (new Date(d.endsAt) <= new Date(d.startsAt)) {
    return res.status(400).json({ message: 'End time must be after start time' });
  }
  if ((req.user.role === 'club' && d.type !== 'club' && d.type !== 'other') ||
      (req.user.role === 'department' && d.type !== 'department' && d.type !== 'other')) {
    return res.status(403).json({ message: 'Your account cannot create this event type' });
  }
  if (d.registrationMode === 'team' && d.teamSizeMax < d.teamSizeMin) {
    return res.status(400).json({ message: 'Max team size must be greater than or equal to min team size' });
  }
  const e = await Event.create({
    ...d,
    organizer: req.user.id,
    organizerName: req.user.clubName || req.user.department || req.user.name
  });
  await notifyEveryoneExcept(req.user.id, {
    title: 'New campus event',
    message: `${e.organizerName} published "${e.title}". View the event and registration details in EventNest.`,
    event: e.id,
    category: 'event'
  });
  res.status(201).json({ event: e });
}));

r.patch('/:id', allow('club', 'department', 'admin'), wrap(async (req, res) => {
  const e = await Event.findById(req.params.id);
  if (!e) return res.status(404).json({ message: 'Event not found' });
  if (req.user.role !== 'admin' && String(e.organizer) !== req.user.id) {
    return res.status(403).json({ message: 'Only the event organizer can edit this event' });
  }
  const before = {
    title: e.title, venue: e.venue, startsAt: e.startsAt, endsAt: e.endsAt,
    registrationDeadline: e.registrationDeadline, fee: e.fee, capacity: e.capacity,
    baseCredits: e.baseCredits, status: e.status
  };
  const allowed = ['title', 'description', 'venue', 'startsAt', 'endsAt', 'registrationDeadline', 'capacity', 'fee', 'baseCredits', 'imageUrl', 'status', 'tags', 'registrationMode', 'teamSizeMin', 'teamSizeMax'];
  for (const k of allowed) if (req.body[k] !== undefined) e[k] = req.body[k];
  if (new Date(e.endsAt) <= new Date(e.startsAt)) {
    return res.status(400).json({ message: 'End time must be after start time' });
  }
  if (req.body.registrationDeadline !== undefined && String(before.registrationDeadline ?? '') !== String(e.registrationDeadline ?? '')) {
    e.deadlineReminder24hSentAt = undefined;
    e.deadlineReminder1hSentAt = undefined;
  }
  await e.save();
  const changed = allowed.filter(k => req.body[k] !== undefined && String(before[k] ?? '') !== String(e[k] ?? ''));
  const deadlineChanged = changed.includes('registrationDeadline');
  if (changed.length) {
    await notifyEveryoneExcept(req.user.id, {
      title: deadlineChanged ? 'Event deadline/details updated' : 'Event details updated',
      message: `"${e.title}" was updated by ${e.organizerName}. Please review the latest event details in EventNest.`,
      event: e.id,
      category: deadlineChanged ? 'deadline' : 'event'
    });
  }
  res.json({ event: e, changed });
}));

r.post('/:id/cancel', allow('club', 'department', 'admin'), wrap(async (req, res) => {
  const e = await Event.findById(req.params.id);
  if (!e) return res.status(404).json({ message: 'Event not found' });
  if (req.user.role !== 'admin' && String(e.organizer) !== req.user.id) {
    return res.status(403).json({ message: 'Only the event organizer can cancel this event' });
  }
  if (e.status === 'cancelled') {
    return res.status(409).json({ message: 'Event is already cancelled' });
  }
  e.status = 'cancelled';
  e.eventQrTokenHash = undefined;
  e.eventQrExpiresAt = undefined;
  await e.save();

  const studentIds = await Registration.find({ event: e._id, status: 'registered' }).distinct('student');
  if (studentIds.length) {
    await notifyUsers(studentIds, {
      event: e._id,
      title: 'Event cancelled',
      message: `"${e.title}" scheduled for ${new Date(e.startsAt).toLocaleString()} has been cancelled by ${e.organizerName}.`,
      category: 'event'
    });
  }
  res.json({ message: `Event "${e.title}" has been cancelled and registered students were notified.`, event: e });
}));

r.get('/mine/created', allow('club', 'department', 'admin'), wrap(async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { organizer: req.user.id };
  const events = await Event.find(filter).sort({ startsAt: 1 });
  res.json({ events: await attachSlotCounts(events) });
}));

r.get('/:id/attendees', allow('club', 'department', 'admin'), wrap(async (req, res) => {
  const e = await Event.findById(req.params.id);
  if (!e) return res.status(404).json({ message: 'Event not found' });
  if (req.user.role !== 'admin' && String(e.organizer) !== req.user.id) {
    return res.status(403).json({ message: 'Not your event' });
  }
  const registrations = await Registration.find({ event: e.id, status: 'registered' })
    .populate('student', 'name email studentId credits department')
    .sort({ createdAt: 1 });
  const attendedCount = registrations.filter(rg => ['participated', 'success', 'verified', 'attended'].includes(rg.participationStatus)).length;
  const attendanceRate = registrations.length ? Math.round((attendedCount / registrations.length) * 100) : 0;
  res.json({ registrations, summary: { total: registrations.length, attended: attendedCount, attendanceRate } });
}));

// Download attendance report in CSV or PDF format
r.get('/:id/attendance-report', allow('club', 'department', 'admin'), wrap(async (req, res) => {
  const e = await Event.findById(req.params.id);
  if (!e) return res.status(404).json({ message: 'Event not found' });
  if (req.user.role !== 'admin' && String(e.organizer) !== req.user.id) {
    return res.status(403).json({ message: 'Not your event' });
  }
  const format = String(req.query.format || 'csv').toLowerCase();
  const registrations = await Registration.find({ event: e.id, status: 'registered' })
    .populate('student', 'name email studentId department year')
    .sort({ createdAt: 1 });

  const attendedCount = registrations.filter(rg => ['participated', 'success', 'verified', 'attended'].includes(rg.participationStatus)).length;
  const rate = registrations.length ? Math.round((attendedCount / registrations.length) * 100) : 0;
  const safeName = (e.title || 'event').replace(/[^a-z0-9]+/gi, '-').toLowerCase();

  if (format === 'pdf') {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}-attendance-report.pdf"`);
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    doc.pipe(res);
    doc.fontSize(18).text('EventNest Attendance Report', { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(13).text(`Event: ${e.title}`);
    doc.fontSize(10).text(`Organizer: ${e.organizerName || '—'}   |   Venue: ${e.venue}`);
    doc.text(`Date: ${new Date(e.startsAt).toLocaleString()}`);
    doc.text(`Total Registered: ${registrations.length}   |   Attended: ${attendedCount}   |   Attendance Rate: ${rate}%`);
    doc.moveDown(1);
    doc.fontSize(10).text('Student ID | Name | Department | Status | Result | Credits', { underline: true });
    doc.moveDown(0.3);
    for (const reg of registrations) {
      const s = reg.student || {};
      const statusLabel = ['participated', 'success', 'verified', 'attended'].includes(reg.participationStatus) ? 'Present' : 'Absent';
      doc.text(`${s.studentId || '—'} | ${s.name || '—'} | ${s.department || '—'} | ${statusLabel} | ${reg.result || 'participant'} | ${reg.creditsAwarded || 0}`);
    }
    doc.end();
    return;
  }

  // Default: CSV
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [
    ['Event', e.title, 'Total Registered', registrations.length, 'Attended', attendedCount, 'Attendance %', `${rate}%`].map(esc).join(','),
    ['Student ID', 'Name', 'Email', 'Department', 'Year', 'Team', 'Attendance Status', 'Result', 'Credits Awarded'].map(esc).join(',')
  ];
  for (const reg of registrations) {
    const s = reg.student || {};
    const statusLabel = ['participated', 'success', 'verified', 'attended'].includes(reg.participationStatus) ? 'Present' : 'Absent';
    lines.push([
      s.studentId || '', s.name || '', s.email || '', s.department || '', s.year || '',
      reg.teamName || '', statusLabel, reg.result || 'participant', reg.creditsAwarded || 0
    ].map(esc).join(','));
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}-attendance-report.csv"`);
  res.send(lines.join('\n'));
}));

export default r;
