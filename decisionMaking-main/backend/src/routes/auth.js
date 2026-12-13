const express = require('express');
const User = require('../models/User');
const { requireAuth, signToken } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, roleLabel, preferredAlgorithm } = req.body || {};

    if (!name || !String(name).trim() || !email || !String(email).trim() || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    if (String(name).trim().length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters long.' });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: String(password),
      roleLabel: roleLabel ? String(roleLabel).trim() : 'Decision Maker',
      preferredAlgorithm: ['wsm', 'topsis', 'wpm'].includes(preferredAlgorithm)
        ? preferredAlgorithm
        : 'wsm',
    });

    const token = signToken(user._id.toString());
    return res.status(201).json({
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    if (err.name === 'ValidationError') {
      const firstMsg = Object.values(err.errors)[0]?.message || 'Invalid registration data.';
      return res.status(400).json({ error: firstMsg });
    }
    return res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const isMatch = await user.comparePassword(String(password));
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user._id.toString());
    return res.json({
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    return res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  return res.json({ user: req.user.toSafeObject() });
});

// PATCH /api/auth/profile
router.patch('/profile', requireAuth, async (req, res) => {
  try {
    const { name, roleLabel, preferredAlgorithm } = req.body || {};
    if (name !== undefined) {
      if (String(name).trim().length < 2) {
        return res.status(400).json({ error: 'Name must be at least 2 characters.' });
      }
      req.user.name = String(name).trim();
    }
    if (roleLabel !== undefined) {
      req.user.roleLabel = String(roleLabel).trim();
    }
    if (preferredAlgorithm !== undefined && ['wsm', 'topsis', 'wpm'].includes(preferredAlgorithm)) {
      req.user.preferredAlgorithm = preferredAlgorithm;
    }

    await req.user.save();
    return res.json({ user: req.user.toSafeObject() });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Could not update profile.' });
  }
});

module.exports = router;
