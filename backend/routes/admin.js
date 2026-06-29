const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const User = require('../models/User');
const Society = require('../models/Society');
const VisitorLog = require('../models/VisitorLog');
const KnownPerson = require('../models/KnownPerson');
const { protect, authorize } = require('../middleware/auth');
const { sendPushToUsers } = require('../services/pushService');
const faceClient = require('../services/faceClient');

router.use(protect, authorize('owner'));

const FACES_DIR = path.join(__dirname, '..', 'uploads', 'faces');

const ensureDir = (dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
};

router.get('/pending', async (req, res) => {
  try {
    const pending = await User.find({
      societyCode: req.user.societyCode,
      status: 'pending',
    }).select('-password').sort({ createdAt: -1 });

    res.json({ success: true, data: pending });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.put('/approve/:userId', async (req, res) => {
  try {
    const user = await User.findOne({
      _id: req.params.userId,
      societyCode: req.user.societyCode,
      status: 'pending',
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found or already processed' });
    }

    user.status = 'approved';
    await user.save();

    if (user.pushToken) {
      sendPushToUsers([user], {
        title: 'Account Approved!',
        body: `Your GateGuard account has been approved. You can now log in.`,
        data: { type: 'account_approved' },
      });
    }

    res.json({ success: true, message: `${user.name} has been approved`, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.put('/reject/:userId', async (req, res) => {
  try {
    const user = await User.findOne({
      _id: req.params.userId,
      societyCode: req.user.societyCode,
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.status = 'rejected';
    await user.save();

    res.json({ success: true, message: `${user.name} has been rejected` });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/members', async (req, res) => {
  try {
    const members = await User.find({
      societyCode: req.user.societyCode,
      role: 'member',
      status: 'approved',
    }).select('-password').sort({ name: 1 });

    res.json({ success: true, data: members });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/guards', async (req, res) => {
  try {
    const guards = await User.find({
      societyCode: req.user.societyCode,
      role: 'guard',
      status: 'approved',
    }).select('-password').sort({ name: 1 });

    res.json({ success: true, data: guards });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.put('/assign-flat/:userId', async (req, res) => {
  try {
    const { flatNumber } = req.body;

    if (!flatNumber) {
      return res.status(400).json({ success: false, message: 'Flat number is required' });
    }

    const existingResident = await User.findOne({
      societyCode: req.user.societyCode,
      flatNumber: flatNumber.toUpperCase(),
      _id: { $ne: req.params.userId },
      status: 'approved',
    });

    if (existingResident) {
      return res.status(400).json({
        success: false,
        message: `Flat ${flatNumber} is already assigned to ${existingResident.name}`,
      });
    }

    const user = await User.findOneAndUpdate(
      { _id: req.params.userId, societyCode: req.user.societyCode, role: 'member' },
      { flatNumber: flatNumber.toUpperCase() },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ success: false, message: 'Member not found' });
    }

    res.json({ success: true, message: `Flat ${flatNumber} assigned to ${user.name}`, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/stats', async (req, res) => {
  try {
    const code = req.user.societyCode;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [totalMembers, totalGuards, pendingCount, todayVisitors, approvedToday, deniedToday] =
      await Promise.all([
        User.countDocuments({ societyCode: code, role: 'member', status: 'approved' }),
        User.countDocuments({ societyCode: code, role: 'guard', status: 'approved' }),
        User.countDocuments({ societyCode: code, status: 'pending' }),
        VisitorLog.countDocuments({ societyCode: code, createdAt: { $gte: today } }),
        VisitorLog.countDocuments({ societyCode: code, status: { $in: ['approved', 'auto_approved'] }, createdAt: { $gte: today } }),
        VisitorLog.countDocuments({ societyCode: code, status: 'denied', createdAt: { $gte: today } }),
      ]);

    const knownPersonsCount = await KnownPerson.countDocuments({ societyCode: code, isActive: true });

    res.json({
      success: true,
      data: { totalMembers, totalGuards, pendingCount, todayVisitors, approvedToday, deniedToday, knownPersonsCount },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/storage-stats', async (req, res) => {
  try {
    const code = req.user.societyCode;
    const [delivery, service, guest, autoAccess, pending, expired] = await Promise.all([
      VisitorLog.countDocuments({ societyCode: code, retentionCategory: 'delivery' }),
      VisitorLog.countDocuments({ societyCode: code, retentionCategory: 'service' }),
      VisitorLog.countDocuments({ societyCode: code, retentionCategory: 'guest' }),
      VisitorLog.countDocuments({ societyCode: code, retentionCategory: 'auto_access' }),
      VisitorLog.countDocuments({ societyCode: code, status: 'pending' }),
      VisitorLog.countDocuments({ societyCode: code, status: 'expired' }),
    ]);

    res.json({
      success: true,
      data: { delivery, service, guest, autoAccess, pending, expired },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ─── Known Persons (Auto-Access) ──────────────────────────────────────────────

router.post('/known-persons', async (req, res) => {
  try {
    const { name, relation, flatNumber, faceImageBase64, isAutoAccess } = req.body;

    console.log(`[known-persons] body keys: ${Object.keys(req.body).join(', ')}`);
    console.log(`[known-persons] name=${name} relation=${relation} flat=${flatNumber} hasFace=${!!faceImageBase64} faceLen=${faceImageBase64 ? faceImageBase64.length : 0}`);

    if (!name || !relation || !flatNumber) {
      return res.status(400).json({ success: false, message: 'Name, relation, and flat number are required' });
    }

    const person = await KnownPerson.create({
      societyCode: req.user.societyCode,
      name,
      relation,
      flatNumber: flatNumber.toUpperCase(),
      addedBy: req.user._id,
      isAutoAccess: isAutoAccess !== false,
    });
    console.log(`[known-persons] ✅ Created person ${person._id}`);

    let faceEnrolled = false;
    if (faceImageBase64) {
      console.log(`[known-persons] 📸 faceImageBase64 length=${faceImageBase64.length}, first 50 chars=${faceImageBase64.substring(0, 50)}`);
      const dir = path.join(FACES_DIR, req.user.societyCode);
      ensureDir(dir);
      const filePath = path.join(dir, `${person._id}.jpg`);
      const buffer = Buffer.from(faceImageBase64, 'base64');
      fs.writeFileSync(filePath, buffer);
      person.faceImagePath = `/uploads/faces/${req.user.societyCode}/${person._id}.jpg`;
      console.log(`[known-persons] 💾 Saved image to ${filePath} (${buffer.length} bytes)`);

      console.log(`[known-persons] 🔄 Calling faceClient.enroll...`);
      const enrollResult = await faceClient.enroll(
        faceImageBase64,
        person._id.toString(),
        name,
        req.user.societyCode,
        flatNumber.toUpperCase()
      );
      console.log(`[known-persons] 🔄 enrollResult=`, JSON.stringify(enrollResult));

      if (enrollResult.success && enrollResult.encoding) {
        person.faceEncoding = enrollResult.encoding;
        faceEnrolled = true;
        console.log(`[known-persons] ✅ Face enrolled, encoding length=${enrollResult.encoding.length}`);
      } else {
        console.log(`[known-persons] ⚠️ Face enrollment failed: ${enrollResult.error || 'unknown'}`);
      }

      await person.save();
      console.log(`[known-persons] ✅ Person saved after enroll`);
    }

    console.log(`[known-persons] ✅ Sending 201 response (faceEnrolled=${faceEnrolled})`);
    res.status(201).json({
      success: true,
      message: faceEnrolled ? 'Person added with face data' : 'Person added (face enrollment pending — service unavailable)',
      data: person,
      faceEnrolled,
    });
  } catch (error) {
    console.error('[known-persons] ❌ CATCH ERROR:', error.message);
    console.error('[known-persons] ❌ Error stack:', error.stack);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/known-persons', async (req, res) => {
  try {
    const persons = await KnownPerson.find({
      societyCode: req.user.societyCode,
      isActive: true,
    }).sort({ name: 1 });

    res.json({ success: true, data: persons });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.put('/known-persons/:personId', async (req, res) => {
  try {
    const { name, relation, flatNumber, isAutoAccess, faceImageBase64 } = req.body;

    const person = await KnownPerson.findOne({
      _id: req.params.personId,
      societyCode: req.user.societyCode,
      isActive: true,
    });

    if (!person) {
      return res.status(404).json({ success: false, message: 'Person not found' });
    }

    if (name) person.name = name;
    if (relation) person.relation = relation;
    if (flatNumber) person.flatNumber = flatNumber.toUpperCase();
    if (isAutoAccess !== undefined) person.isAutoAccess = isAutoAccess;

    if (faceImageBase64) {
      const dir = path.join(FACES_DIR, req.user.societyCode);
      ensureDir(dir);
      const filePath = path.join(dir, `${person._id}.jpg`);
      const buffer = Buffer.from(faceImageBase64, 'base64');
      fs.writeFileSync(filePath, buffer);
      person.faceImagePath = `/uploads/faces/${req.user.societyCode}/${person._id}.jpg`;

      const enrollResult = await faceClient.enroll(
        faceImageBase64,
        person._id.toString(),
        person.name,
        req.user.societyCode,
        person.flatNumber
      );
      if (enrollResult.success && enrollResult.encoding) {
        person.faceEncoding = enrollResult.encoding;
      }
    }

    await person.save();
    res.json({ success: true, message: 'Person updated', data: person });
  } catch (error) {
    console.error('Update known person error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.delete('/known-persons/:personId', async (req, res) => {
  try {
    const person = await KnownPerson.findOne({
      _id: req.params.personId,
      societyCode: req.user.societyCode,
    });

    if (!person) {
      return res.status(404).json({ success: false, message: 'Person not found' });
    }

    person.isActive = false;
    await person.save();

    if (person.faceImagePath) {
      const fullPath = path.join(__dirname, '..', person.faceImagePath);
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    }

    await faceClient.removeEnrollment(person._id.toString());

    res.json({ success: true, message: `${person.name} removed from auto-access list` });
  } catch (error) {
    console.error('Delete known person error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
