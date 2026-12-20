import { Router } from 'express';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import { Event, Registration, User } from '../models/index.js';
import { auth, allow } from '../middleware/auth.js';
import { wrap } from '../utils/async.js';
import { notifyUsers } from '../utils/notify.js';

const r = Router();
r.use(auth);

function gateway() {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new Error('Online payment is not configured. Ask the administrator to configure Razorpay test/live keys.');
  }
  return new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
}

r.post('/participation/verify', allow('student'), wrap(async (req, res) => {
  const token = String(req.body?.token || '').trim();
  if (!/^[a-f0-9]{64}$/i.test(token)) return res.status(400).json({ message: 'This event QR token is invalid. Ask the organizer to generate a fresh QR.' });
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const event = await Event.findOne({ eventQrTokenHash: tokenHash, eventQrExpiresAt: { $gt: new Date() }, status: 'published' }).select('+eventQrTokenHash');
  if (!event) return res.status(400).json({ message: 'This event QR has expired or is invalid. Ask the organizer to generate a new one.' });
  const reg = await Registration.findOne({ event: event._id, student: req.user.id, status: 'registered' }).populate('student', 'name');
  if (!reg) return res.status(403).json({ message: 'You must be registered for this event to verify participation.' });
  if (['participated', 'success', 'verified', 'attended'].includes(reg.participationStatus)) return res.status(409).json({ message: 'Your participation for this event has already been recorded.' });
  reg.participationStatus = 'participated';
  reg.qrUsedAt = new Date();
  await reg.save();
  await notifyUsers([reg.student._id, event.organizer], { event: event.id, title: 'Participation confirmed', message: `${reg.student.name} scanned the shared QR code. Participation in ${event.title} is now marked Participated.`, category: 'registration' });
  res.json({ message: 'Success! Your participation has been recorded.', participation: { eventId: event.id, eventTitle: event.title, result: reg.result, creditsAwarded: reg.creditsAwarded, certificateIssued: false, participationStatus: 'participated', verifiedAt: reg.qrUsedAt } });
}));

r.post('/:eventId', allow('student'), wrap(async (req, res) => {
  const event = await Event.findById(req.params.eventId);
  if (!event || event.status !== 'published') return res.status(404).json({ message: 'Event is unavailable' });
  if (event.startsAt <= new Date()) return res.status(400).json({ message: 'Registration is closed because the event has started' });
  if (event.registrationDeadline && event.registrationDeadline < new Date()) return res.status(400).json({ message: 'Registration deadline has passed' });

  const existing = await Registration.findOne({ event: event.id, student: req.user.id });
  if (existing && existing.status === 'registered') return res.status(409).json({ message: 'You are already registered' });

  const count = await Registration.countDocuments({ event: event.id, status: 'registered' });
  if (event.capacity > 0 && count >= event.capacity) return res.status(400).json({ message: 'Event is full' });

  // Strict team validation when event is team-based (name + roll no. required for lead & members)
  let teamName;
  let teamLead;
  let teamMembers = [];
  if (event.registrationMode === 'team') {
    const minSize = Math.max(2, Number(event.teamSizeMin) || 2);
    const maxSize = Math.max(minSize, Number(event.teamSizeMax) || minSize);
    teamName = String(req.body?.teamName || '').trim();
    if (!teamName) return res.status(400).json({ message: 'Please enter a team name to register for this team event.' });
    const leadName = String(req.body?.teamLead?.name || req.user.name || '').trim();
    const leadRoll = String(req.body?.teamLead?.studentId || req.user.studentId || '').trim();
    if (!leadName || !leadRoll) {
      return res.status(400).json({ message: 'Please enter both the Team Lead name and roll number.' });
    }
    teamLead = { name: leadName, studentId: leadRoll };
    const rawMembers = Array.isArray(req.body?.teamMembers) ? req.body.teamMembers : [];
    teamMembers = rawMembers
      .map(m => ({ name: String(m?.name || '').trim(), email: String(m?.email || '').trim(), studentId: String(m?.studentId || '').trim() }))
      .filter(m => m.name.length > 0 && m.studentId.length > 0);
    const totalSize = 1 + teamMembers.length;
    if (totalSize < minSize) {
      return res.status(400).json({ message: `This team event requires at least ${minSize} participants (Team Lead + at least ${minSize - 1} member${minSize - 1 > 1 ? 's' : ''} with Name and Roll No.).` });
    }
    if (totalSize > maxSize) {
      return res.status(400).json({ message: `Team size cannot exceed ${maxSize} participants (including Team Lead).` });
    }
  }

  if (event.fee > 0) {
    const order = await gateway().orders.create({ amount: Math.round(event.fee * 100), currency: 'INR', receipt: `${event.id}-${req.user.id}` });
    const reg = await Registration.findOneAndUpdate(
      { event: event.id, student: req.user.id },
      { event: event.id, student: req.user.id, status: 'pending_payment', paymentStatus: 'created', paymentOrderId: order.id, teamName, teamLead, teamMembers },
      { upsert: true, new: true }
    );
    return res.status(201).json({ requiresPayment: true, order: { id: order.id, amount: order.amount, currency: order.currency, keyId: process.env.RAZORPAY_KEY_ID }, registrationId: reg.id });
  }

  const reg = await Registration.findOneAndUpdate(
    { event: event.id, student: req.user.id },
    { event: event.id, student: req.user.id, status: 'registered', paymentStatus: 'not_required', teamName, teamLead, teamMembers },
    { upsert: true, new: true }
  );
  await notifyUsers([req.user.id, event.organizer], { event: event.id, title: 'New event registration', message: `${req.user.name}${teamName ? ` (Team ${teamName})` : ''} registered for ${event.title}.`, category: 'registration' });
  res.status(201).json({ requiresPayment: false, registration: reg });
}));

// Student cancels their registration
r.delete('/:eventId', allow('student'), wrap(async (req, res) => {
  const event = await Event.findById(req.params.eventId);
  if (!event) return res.status(404).json({ message: 'Event not found' });
  if (event.startsAt <= new Date()) return res.status(400).json({ message: 'Cannot cancel after the event has started.' });
  const reg = await Registration.findOne({ event: event.id, student: req.user.id, status: 'registered' });
  if (!reg) return res.status(404).json({ message: 'Active registration not found.' });
  if (['participated', 'success', 'verified', 'attended'].includes(reg.participationStatus)) {
    return res.status(400).json({ message: 'Cannot cancel after participation has been verified.' });
  }
  reg.status = 'cancelled';
  await reg.save();
  await notifyUsers([event.organizer], { event: event.id, title: 'Registration cancelled', message: `${req.user.name} cancelled their registration for ${event.title}.`, category: 'registration' });
  res.json({ message: 'Your registration has been cancelled.' });
}));

r.post('/payment/verify', allow('student'), wrap(async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, registrationId } = req.body;
  const reg = await Registration.findOne({ _id: registrationId, student: req.user.id, paymentOrderId: razorpay_order_id });
  if (!reg) return res.status(404).json({ message: 'Payment registration not found' });
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
  const supplied = String(razorpay_signature || '');
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(supplied))) return res.status(400).json({ message: 'Payment signature verification failed' });
  reg.paymentId = razorpay_payment_id;
  reg.paymentStatus = 'paid';
  reg.status = 'registered';
  await reg.save();
  const event = await Event.findById(reg.event);
  await notifyUsers([req.user.id, event.organizer], { event: reg.event, title: 'Registration confirmed', message: `Payment received. ${req.user.name} is registered for ${event.title}.`, category: 'registration' });
  res.json({ message: 'Payment verified and registration confirmed', registration: reg });
}));

r.get('/mine', allow('student'), wrap(async (req, res) => {
  const registrations = await Registration.find({ student: req.user.id, status: 'registered' }).populate('event');
  registrations.sort((a, b) => (a.event?.startsAt || 0) - (b.event?.startsAt || 0));
  res.json({ registrations });
}));

r.post('/events/:eventId/participation-qr', allow('club', 'department'), wrap(async (req, res) => {
  const event = await Event.findById(req.params.eventId).select('+eventQrTokenHash');
  if (!event) return res.status(404).json({ message: 'Event not found' });
  if (String(event.organizer) !== req.user.id) return res.status(403).json({ message: 'Only this event organizer can generate its QR code.' });
  if (event.resultsPublishedAt) return res.status(409).json({ message: 'Results have already been published for this event.' });
  const count = await Registration.countDocuments({ event: event.id, status: 'registered' });
  if (!count) return res.status(400).json({ message: 'No registered students are available for this event.' });
  const token = crypto.randomBytes(32).toString('hex');
  const minutes = Math.min(120, Math.max(1, Number(req.body?.validityMinutes) || 15));
  event.eventQrTokenHash = crypto.createHash('sha256').update(token).digest('hex');
  event.eventQrExpiresAt = new Date(Date.now() + minutes * 60 * 1000);
  await event.save();
  const regs = await Registration.find({ event: event.id, status: 'registered' }).distinct('student');
  await notifyUsers(regs, { event: event.id, title: 'Event participation QR is ready', message: `The shared participation QR for ${event.title} is ready. Scan it or enter its copied token within ${minutes} minutes.`, category: 'registration' });
  res.json({ token, expiresAt: event.eventQrExpiresAt, eventTitle: event.title, validityMinutes: minutes });
}));

r.post('/events/:eventId/results', allow('club', 'department'), wrap(async (req, res) => {
  const event = await Event.findById(req.params.eventId);
  if (!event) return res.status(404).json({ message: 'Event not found' });
  if (String(event.organizer) !== req.user.id) return res.status(403).json({ message: 'Only the event organizer can publish results.' });
  if (event.resultsPublishedAt) return res.status(409).json({ message: 'Results have already been published.' });
  const allRegs = await Registration.find({ event: event.id, status: 'registered' }).populate('student', 'name');
  const regs = allRegs.filter(x => x.participationStatus === 'participated');
  if (!regs.length) return res.status(400).json({ message: 'No students have verified participation yet. Students must scan the shared event QR first.' });
  const grades = req.body?.results;
  if (!Array.isArray(grades) || grades.length !== regs.length) return res.status(400).json({ message: 'Submit a grade for every student who successfully participated.' });
  const map = new Map(grades.map(x => [String(x.registrationId), x.result]));
  const allowed = ['participant', 'first', 'second', 'third'];
  if (regs.some(x => !allowed.includes(map.get(String(x._id))))) return res.status(400).json({ message: 'Choose Participant, 1st, 2nd or 3rd for every student.' });
  for (const rank of ['first', 'second', 'third']) {
    if ([...map.values()].filter(x => x === rank).length > 1) return res.status(400).json({ message: `Only one student can receive ${rank === 'first' ? '1st' : rank === 'second' ? '2nd' : '3rd'} place.` });
  }
  const notices = [];
  for (const reg of regs) {
    const result = map.get(String(reg._id));
    const credits = result === 'first' ? event.baseCredits * 3 : result === 'second' ? event.baseCredits * 2 : result === 'third' ? event.baseCredits * 1.5 : event.baseCredits;
    reg.result = result;
    reg.creditsAwarded = credits;
    reg.certificateIssued = true;
    reg.participationStatus = 'success';
    reg.notifiedAt = new Date();
    await reg.save();
    await User.findByIdAndUpdate(reg.student._id, { $inc: { credits } });
    notices.push(reg.student._id);
  }
  event.resultsPublishedAt = new Date();
  event.eventQrTokenHash = undefined;
  event.eventQrExpiresAt = undefined;
  await event.save();
  await notifyUsers([...notices, req.user.id], { event: event.id, title: 'Results published — certificate ready', message: `Results for ${event.title} are final. Your participation certificate is now available in Registered Events and your profile.`, category: 'certificate' });
  res.json({ message: 'Results published. Certificates are now available to all participating students.', resultsPublishedAt: event.resultsPublishedAt });
}));

r.get('/:registrationId/certificate', allow('student'), wrap(async (req, res) => {
  const reg = await Registration.findOne({ _id: req.params.registrationId, student: req.user.id, status: 'registered', certificateIssued: true, participationStatus: 'success' }).populate('event').populate('student', 'name studentId');
  if (!reg) return res.status(404).json({ message: 'Certificate is available only after successful participation and organizer result publication.' });
  const PDFDocument = (await import('pdfkit')).default;
  const doc = new PDFDocument({ size: 'A4', margin: 55 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=EventNest-${reg.event.title.replace(/[^a-z0-9]+/gi, '-')}-certificate.pdf`);
  doc.pipe(res);
  doc.rect(25, 25, 545, 792).lineWidth(2).stroke('#9ab85c');
  doc.rect(34, 34, 527, 774).lineWidth(.7).stroke('#d5dfc4');
  doc.moveDown(4).fontSize(13).fillColor('#6c8c3d').text('EVENTNEST', { align: 'center', characterSpacing: 3 });
  doc.moveDown(2).fontSize(30).fillColor('#1b2a40').text('CERTIFICATE', { align: 'center' });
  doc.fontSize(12).fillColor('#758196').text('OF PARTICIPATION & ACHIEVEMENT', { align: 'center', characterSpacing: 1 });
  doc.moveDown(3).fontSize(14).fillColor('#566276').text('This certificate is proudly presented to', { align: 'center' });
  doc.moveDown(1).fontSize(27).fillColor('#1b2a40').text(reg.student.name, { align: 'center' });
  const place = { first: '1st place', second: '2nd place', third: '3rd place', participant: 'participating' }[reg.result] || 'participating';
  doc.moveDown(1).fontSize(13).fillColor('#566276').text(`for ${place === 'participating' ? 'participating in' : `achieving ${place} in`} the event`, { align: 'center' });
  doc.moveDown(.7).fontSize(20).fillColor('#648638').text(reg.event.title, { align: 'center' });
  doc.moveDown(1).fontSize(12).fillColor('#566276').text(`held on ${new Date(reg.event.startsAt).toLocaleDateString()}`, { align: 'center' });
  doc.moveDown(2).fontSize(14).fillColor('#1b2a40').text(`${reg.creditsAwarded} CREDIT POINTS AWARDED`, { align: 'center' });
  doc.moveDown(5).fontSize(10).fillColor('#7d8796').text('Campus Event Management System', { align: 'center' });
  doc.end();
}));

export default r;
