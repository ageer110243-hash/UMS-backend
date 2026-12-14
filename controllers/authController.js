import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { sendToken } from '../utils/token.js';

export const login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password required' });
  }

  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  const ok = user && (await bcrypt.compare(password, user.passwordHash));

  // Dono surat me same message, taake koi email guess na kar sake
  if (!ok) return res.status(401).json({ message: 'Invalid email or password' });
  if (user.status !== 'Active') {
    return res.status(403).json({ message: 'Account is not active' });
  }

  user.lastLoginAt = new Date();
  await user.save();
  sendToken(res, user);
};

export const logout = (req, res) => {
  res.clearCookie('token');
  res.json({ success: true, message: 'Logged out' });
};

export const getMe = (req, res) => {
  const u = req.user;
  res.json({ id: u._id, name: u.name, email: u.email, role: u.role });
};

// ---- Admin ke kaam ----

export const createUser = async (req, res) => {
  const { institutionalId, name, email, password, role, departmentId, phone } = req.body;
  if (!password || password.length < 8) {
    return res.status(400).json({ message: 'Password must be at least 8 characters' });
  }
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await User.create({
    institutionalId, name, email, passwordHash, role, departmentId, phone,
  });
  res.status(201).json({ id: user._id, name: user.name, role: user.role });
};

export const getUsers = async (req, res) => {
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.status) filter.status = req.query.status;

  const users = await User.find(filter)
    .populate('departmentId', 'name code')
    .sort({ createdAt: -1 });
  res.json(users);
};

export const updateUserStatus = async (req, res) => {
  const { status } = req.body;
  const user = await User.findByIdAndUpdate(
    req.params.id,
    { status },
    { new: true, runValidators: true }
  );
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json({ id: user._id, status: user.status });
};