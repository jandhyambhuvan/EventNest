import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['student', 'department', 'club', 'admin'], required: true },
  studentId: String,
  phone: { type: String, trim: true, index: true },
  passwordResetOtpHash: { type: String, select: false },
  passwordResetOtpExpiresAt: { type: Date, select: false },
  department: String,
  clubName: String,
  branch: String,
  year: { type: Number, min: 1, max: 5 },
  interests: [{ type: String, trim: true }],
  timetableSlots: [{ day: String, startHour: Number, endHour: Number }],
  credits: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
  reminderPreferences: {
    enabled: { type: Boolean, default: true },
    offsets: { type: [Number], default: [1440, 30, 10, 5] }
  }
}, { timestamps: true });

const eventSchema = new Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  type: { type: String, enum: ['club', 'department', 'other'], required: true },
  tags: [{ type: String, trim: true }],
  organizer: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  organizerName: String,
  venue: { type: String, required: true },
  startsAt: { type: Date, required: true },
  endsAt: { type: Date, required: true },
  registrationDeadline: Date,
  capacity: { type: Number, default: 0 },
  registrationMode: { type: String, enum: ['individual', 'team'], default: 'individual' },
  teamSizeMin: { type: Number, default: 1, min: 1 },
  teamSizeMax: { type: Number, default: 1, max: 4 },
  fee: { type: Number, default: 0, min: 0 },
  baseCredits: { type: Number, default: 1, min: 0 },
  status: { type: String, enum: ['published', 'cancelled', 'completed'], default: 'published' },
  imageUrl: String,
  eventQrTokenHash: { type: String, select: false },
  eventQrExpiresAt: Date,
  resultsPublishedAt: Date,
  deadlineReminder24hSentAt: Date,
  deadlineReminder1hSentAt: Date,
  startReminder24hSentAt: Date,
  startReminder30mSentAt: Date,
  startReminder10mSentAt: Date,
  startReminder5mSentAt: Date
}, { timestamps: true });

const registrationSchema = new Schema({
  event: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['pending_payment', 'registered', 'waitlisted', 'cancelled'], default: 'registered' },
  teamName: String,
  teamLead: { name: String, studentId: String },
  teamMembers: [{ name: String, email: String, studentId: String }],
  paymentStatus: { type: String, enum: ['not_required', 'created', 'paid', 'failed'], default: 'not_required' },
  paymentOrderId: String,
  paymentId: String,
  result: { type: String, enum: ['participant', 'first', 'second', 'third', 'winner', 'not_awarded'], default: 'participant' },
  creditsAwarded: { type: Number, default: 0 },
  certificateIssued: { type: Boolean, default: false },
  participationStatus: { type: String, enum: ['not_marked', 'attended', 'verified', 'participated', 'success'], default: 'not_marked' },
  qrTokenHash: { type: String, select: false },
  qrExpiresAt: Date,
  qrUsedAt: Date,
  notifiedAt: Date
}, { timestamps: true });

registrationSchema.index({ event: 1, student: 1 }, { unique: true });
registrationSchema.index({ qrTokenHash: 1 }, { sparse: true });

const notificationSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  title: String,
  message: String,
  category: { type: String, enum: ['event', 'registration', 'deadline', 'credits', 'certificate', 'general'], default: 'general' },
  read: { type: Boolean, default: false },
  event: { type: Schema.Types.ObjectId, ref: 'Event' }
}, { timestamps: true });

const auditLogSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User' },
  role: String,
  action: { type: String, required: true },
  target: String,
  meta: Schema.Types.Mixed
}, { timestamps: true });

const feedbackSchema = new Schema({
  event: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  rating: { type: Number, min: 1, max: 5, required: true },
  comment: { type: String, trim: true }
}, { timestamps: true });
feedbackSchema.index({ event: 1, student: 1 }, { unique: true });

export const User = model('User', userSchema);
export const Event = model('Event', eventSchema);
export const Registration = model('Registration', registrationSchema);
export const Notification = model('Notification', notificationSchema);
export const AuditLog = model('AuditLog', auditLogSchema);
export const Feedback = model('Feedback', feedbackSchema);
