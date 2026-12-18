const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { asyncHandler } = require('../utils/helpers');

const signToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, preferredLanguage, role } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({
      success: false,
      message: 'Name, email, and password are required.',
    });
  }

  if (password.length < 6) {
    return res.status(400).json({
      success: false,
      message: 'Password must be at least 6 characters long.',
    });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    return res.status(409).json({
      success: false,
      message: 'An account with this email already exists.',
    });
  }

  // Only allow driver or partner self-registration; admin accounts cannot be self-assigned.
  const allowedRole = role === 'partner' ? 'partner' : 'driver';
  const validLang = ['en', 'hi', 'mr'].includes(preferredLanguage) ? preferredLanguage : 'en';

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
    phone: (phone || '').trim(),
    role: allowedRole,
    preferredLanguage: validLang,
  });

  const token = signToken(user._id);
  res.status(201).json({
    success: true,
    message: 'Account created successfully.',
    token,
    user: user.toSafeObject(),
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({
      success: false,
      message: 'Email and password are required.',
    });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  if (!user) {
    return res.status(401).json({
      success: false,
      message: 'Invalid email or password.',
    });
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    return res.status(401).json({
      success: false,
      message: 'Invalid email or password.',
    });
  }

  const token = signToken(user._id);
  res.json({
    success: true,
    message: 'Signed in successfully.',
    token,
    user: user.toSafeObject(),
  });
});

const getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    user: req.user.toSafeObject(),
  });
});

const updatePreferences = asyncHandler(async (req, res) => {
  const { preferredLanguage, name, phone } = req.body;
  const updates = {};
  if (preferredLanguage && ['en', 'hi', 'mr'].includes(preferredLanguage)) {
    updates.preferredLanguage = preferredLanguage;
  }
  if (typeof name === 'string' && name.trim().length > 0) {
    updates.name = name.trim();
  }
  if (typeof phone === 'string') {
    updates.phone = phone.trim();
  }

  const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
  res.json({
    success: true,
    message: 'Preferences updated.',
    user: user.toSafeObject(),
  });
});

const logout = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    message: 'Logged out successfully.',
  });
});

module.exports = { register, login, getMe, updatePreferences, logout };
