import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { User } from '../models/index.js';
import { wrap } from '../utils/async.js';
import { auth } from '../middleware/auth.js';

const r = Router();

// Student self-registration is disabled: accounts are issued by the college administrator.
r.post('/register', wrap(async (req, res) => {
  return res.status(403).json({
    message: 'Self-registration is disabled. Student accounts are issued by the college administrator.'
  });
}));

r.post('/login', wrap(async (req, res) => {
  const { email, password, role } = req.body;
  const user = await User.findOne({ email: String(email || '').toLowerCase() });
  if (!user || !user.isActive || !await bcrypt.compare(password || '', user.passwordHash) || user.role !== role) {
    return res.status(401).json({ message: 'Invalid email, password, or account type' });
  }
  res.json({ token: jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' }), user: safe(user) });
}));

r.get('/me', auth, (req, res) => res.json({ user: safe(req.user) }));

// Change password for any logged-in user
r.post('/change-password', auth, wrap(async (req, res) => {
  const schema = z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(8, 'New password must be at least 8 characters')
  });
  const { currentPassword, newPassword } = schema.parse(req.body);
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) return res.status(400).json({ message: 'Current password is incorrect' });
  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();
  res.json({ message: 'Password updated successfully.' });
}));

// Forgot password step 1: send OTP to registered phone number
r.post('/forgot-password/send-otp', wrap(async (req, res) => {
  const schema = z.object({
    phone: z.string().min(6, 'Enter a valid phone number'),
    role: z.enum(['student', 'department', 'club', 'admin']).optional()
  });
  const { phone, role } = schema.parse(req.body);
  const normalizedPhone = phone.replace(/\s+/g, '');
  const query = { phone: normalizedPhone, isActive: true };
  if (role) query.role = role;
  const user = await User.findOne(query);
  if (!user) {
    return res.status(404).json({ message: 'No active account found with that phone number.' });
  }
  const otp = String(crypto.randomInt(100000, 999999));
  user.passwordResetOtpHash = crypto.createHash('sha256').update(otp).digest('hex');
  user.passwordResetOtpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await user.save();
  console.log(`[EventNest OTP] Password reset OTP for ${user.email} (${normalizedPhone}): ${otp}`);
  res.json({
    message: 'OTP sent to your registered phone number. It expires in 10 minutes.',
    ...(process.env.NODE_ENV !== 'production' ? { demoOtp: otp } : {})
  });
}));

// Forgot password step 2: verify OTP and reset password
r.post('/forgot-password/reset', wrap(async (req, res) => {
  const schema = z.object({
    phone: z.string().min(6),
    otp: z.string().length(6, 'OTP must be 6 digits'),
    newPassword: z.string().min(8, 'New password must be at least 8 characters')
  });
  const { phone, otp, newPassword } = schema.parse(req.body);
  const normalizedPhone = phone.replace(/\s+/g, '');
  const otpHash = crypto.createHash('sha256').update(otp).digest('hex');
  const user = await User.findOne({
    phone: normalizedPhone,
    isActive: true,
    passwordResetOtpHash: otpHash,
    passwordResetOtpExpiresAt: { $gt: new Date() }
  }).select('+passwordResetOtpHash +passwordResetOtpExpiresAt');
  if (!user) {
    return res.status(400).json({ message: 'Invalid or expired OTP.' });
  }
  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.passwordResetOtpHash = undefined;
  user.passwordResetOtpExpiresAt = undefined;
  await user.save();
  res.json({ message: 'Password reset successfully. You can now sign in with your new password.' });
}));

// Update phone number for OTP recovery
r.patch('/phone', auth, wrap(async (req, res) => {
  const schema = z.object({
    phone: z.string().min(6, 'Enter a valid phone number').max(20)
  });
  const { phone } = schema.parse(req.body);
  const normalizedPhone = phone.replace(/\s+/g, '');
  const user = await User.findByIdAndUpdate(
    req.user.id,
    { phone: normalizedPhone },
    { new: true }
  ).select('-passwordHash');
  res.json({ user: safe(user), message: 'Phone number updated successfully.' });
}));

r.patch('/preferences', auth, wrap(async (req, res) => {
  const schema = z.object({
    interests: z.array(z.string().trim()).min(0),
    branch: z.string().optional(),
    year: z.coerce.number().int().min(1).max(5).optional()
  });
  const data = schema.parse(req.body);
  const update = { interests: data.interests };
  if (data.branch !== undefined) update.branch = data.branch;
  if (data.year !== undefined) update.year = data.year;
  const user = await User.findByIdAndUpdate(req.user.id, update, { new: true }).select('-passwordHash');
  res.json({ user: safe(user), message: 'Preferences updated successfully.' });
}));

function safe(u) {
  return {
    _id: u.id || u._id,
    name: u.name,
    email: u.email,
    phone: u.phone || '',
    role: u.role,
    studentId: u.studentId,
    department: u.department,
    branch: u.branch,
    year: u.year,
    interests: u.interests || [],
    clubName: u.clubName,
    credits: u.credits
  };
}

export default r;
