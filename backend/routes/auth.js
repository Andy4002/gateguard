const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Society = require('../models/Society');
const { protect } = require('../middleware/auth');

// Generate JWT
const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '7d' });

// Generate random society code like SG-XXXX
const generateSocietyCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'SG-';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
};

// @route   POST /api/auth/register
// @desc    Register a new user
// @access  Public
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role, societyCode, societyName, gateAssigned } = req.body;

    // Validate required fields
    if (!name || !email || !password || !role) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields' });
    }

    // Check if email already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }

    let finalSocietyCode = societyCode;

    if (role === 'owner') {
      // Owner creates a new society
      if (!societyName) {
        return res.status(400).json({ success: false, message: 'Society name is required for owners' });
      }

      // Generate unique code
      let code;
      let attempts = 0;
      do {
        code = generateSocietyCode();
        attempts++;
      } while ((await Society.findOne({ code })) && attempts < 10);

      finalSocietyCode = code;

      // Create user first
      const owner = await User.create({
        name,
        email,
        password,
        role: 'owner',
        societyCode: finalSocietyCode,
        status: 'approved',
      });

      // Then create society
      await Society.create({
        name: societyName,
        code: finalSocietyCode,
        ownerId: owner._id,
      });

      const token = signToken(owner._id);
      return res.status(201).json({
        success: true,
        message: 'Society created successfully',
        token,
        user: {
          id: owner._id,
          name: owner.name,
          email: owner.email,
          role: owner.role,
          societyCode: owner.societyCode,
          status: owner.status,
        },
        societyCode: finalSocietyCode,
      });
    } else {
      // Guard or Member must provide a valid society code
      if (!societyCode) {
        return res.status(400).json({ success: false, message: 'Society code is required' });
      }

      const society = await Society.findOne({ code: societyCode.toUpperCase() });
      if (!society) {
        return res.status(400).json({ success: false, message: 'Invalid society code. Please check with your Admin.' });
      }

      const user = await User.create({
        name,
        email,
        password,
        role,
        societyCode: societyCode.toUpperCase(),
        status: 'pending',
        gateAssigned: role === 'guard' ? (gateAssigned || 'Main Gate') : undefined,
      });

      return res.status(201).json({
        success: true,
        message: 'Registration successful! Please wait for the Owner to approve your account.',
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status,
        },
      });
    }
  } catch (error) {
    console.error('Register error:', error);
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'Email already exists' });
    }
    res.status(500).json({ success: false, message: 'Server error during registration' });
  }
});

// @route   POST /api/auth/login
// @desc    Login user
// @access  Public
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    if (user.status === 'rejected') {
      return res.status(403).json({ success: false, message: 'Your registration has been rejected by the Owner.' });
    }

    if (user.status === 'pending') {
      return res.status(403).json({
        success: false,
        message: 'Your account is pending Owner approval. Please try again later.',
        isPending: true,
      });
    }

    const token = signToken(user._id);

    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        societyCode: user.societyCode,
        status: user.status,
        flatNumber: user.flatNumber,
        gateAssigned: user.gateAssigned,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Server error during login' });
  }
});

// @route   GET /api/auth/me
// @desc    Get current logged-in user
// @access  Private
router.get('/me', protect, async (req, res) => {
  res.json({ success: true, user: req.user });
});

// @route   PUT /api/auth/push-token
// @desc    Update push notification token
// @access  Private
router.put('/push-token', protect, async (req, res) => {
  try {
    const { pushToken } = req.body;
    await User.findByIdAndUpdate(req.user._id, { pushToken });
    res.json({ success: true, message: 'Push token updated' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
