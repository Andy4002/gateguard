const express = require('express');
const router = express.Router();
const Society = require('../models/Society');
const { protect, authorize } = require('../middleware/auth');

// @route   GET /api/society/info
// @desc    Get current society info
router.get('/info', protect, async (req, res) => {
  try {
    const society = await Society.findOne({ code: req.user.societyCode }).populate('ownerId', 'name email');
    if (!society) {
      return res.status(404).json({ success: false, message: 'Society not found' });
    }
    res.json({ success: true, data: society });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   PUT /api/society/update
// @desc    Owner updates society info
router.put('/update', protect, authorize('owner'), async (req, res) => {
  try {
    const { name, address, city, totalFlats } = req.body;
    const society = await Society.findOneAndUpdate(
      { code: req.user.societyCode },
      { name, address, city, totalFlats },
      { new: true }
    );
    res.json({ success: true, data: society });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/society/validate-code/:code
// @desc    Check if a society code is valid (for registration screen)
router.get('/validate-code/:code', async (req, res) => {
  try {
    const society = await Society.findOne({ code: req.params.code.toUpperCase() });
    if (!society) {
      return res.status(404).json({ success: false, valid: false, message: 'Society code not found' });
    }
    res.json({ success: true, valid: true, societyName: society.name });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
