const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { protect } = require('../middleware/auth');

router.put('/register-token', protect, async (req, res) => {
  try {
    const { pushToken } = req.body;
    if (!pushToken) {
      return res.status(400).json({ success: false, message: 'pushToken is required' });
    }
    req.user.pushToken = pushToken;
    await req.user.save({ validateBeforeSave: false });
    res.json({ success: true, message: 'Push token registered' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.delete('/remove-token', protect, async (req, res) => {
  try {
    req.user.pushToken = null;
    await req.user.save({ validateBeforeSave: false });
    res.json({ success: true, message: 'Push token removed' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
