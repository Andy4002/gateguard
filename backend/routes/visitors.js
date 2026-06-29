const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const VisitorLog = require('../models/VisitorLog');
const KnownPerson = require('../models/KnownPerson');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');
const { sendPushToUsers } = require('../services/pushService');
const faceClient = require('../services/faceClient');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads', 'visitors');

const ensureDir = (dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
};

const saveVisitorPhoto = (societyCode, logId, base64Data) => {
  try {
    const dir = path.join(UPLOADS_DIR, societyCode);
    ensureDir(dir);
    const buffer = Buffer.from(base64Data, 'base64');
    const filePath = path.join(dir, `${logId}.jpg`);
    fs.writeFileSync(filePath, buffer);
    return `/uploads/visitors/${societyCode}/${logId}.jpg`;
  } catch (err) {
    console.error('Photo save error:', err.message);
    return null;
  }
};

router.post('/request', protect, authorize('guard'), async (req, res) => {
  try {
    const { visitorName, flatNumber, purpose, visitorPhone, photoBase64 } = req.body;

    if (!visitorName || !flatNumber || !purpose) {
      return res.status(400).json({ success: false, message: 'Visitor name, flat, and purpose are required' });
    }

    const member = await User.findOne({
      societyCode: req.user.societyCode,
      flatNumber: flatNumber.toUpperCase(),
      role: 'member',
      status: 'approved',
    });

    const log = await VisitorLog.create({
      societyCode: req.user.societyCode,
      visitorName,
      purpose,
      flatNumber: flatNumber.toUpperCase(),
      guardId: req.user._id,
      guardName: req.user.name,
      memberId: member ? member._id : null,
      status: 'pending',
      visitorPhone: visitorPhone || null,
    });

    let photoUrl = null;
    let faceResult = null;

    if (photoBase64) {
      photoUrl = saveVisitorPhoto(req.user.societyCode, log._id.toString(), photoBase64);
      if (photoUrl) {
        log.photoUrl = photoUrl;
      }

      faceResult = await faceClient.recognize(photoBase64, req.user.societyCode);

      if (faceResult && faceResult.matched && faceResult.personId) {
        const knownPerson = await KnownPerson.findById(faceResult.personId);
        if (knownPerson && knownPerson.isAutoAccess && knownPerson.isActive) {
          log.status = 'auto_approved';
          log.autoAccessEntry = true;
          log.decidedAt = new Date();
          log.matchedPersonId = knownPerson._id;
          await log.save();

          const io = req.app.get('io');
          if (io) {
            io.to(`${req.user.societyCode}_guards`).emit('visitor_decision', {
              visitorId: log._id,
              decision: 'auto_approved',
              residentName: 'Auto-access',
              flatNumber: flatNumber.toUpperCase(),
              visitorName,
              matchedPerson: knownPerson.name,
              timestamp: new Date(),
            });
          }

          if (member && member.pushToken) {
            sendPushToUsers([member], {
              title: 'Auto-Access Entry',
              body: `${knownPerson.name} (${knownPerson.relation}) entered — face recognized at gate`,
              image: photoUrl ? `${req.protocol}://${req.get('host')}${photoUrl}` : undefined,
              data: { visitorId: log._id.toString(), type: 'auto_access', flatNumber: flatNumber.toUpperCase() },
            });
          }

          return res.status(201).json({
            success: true,
            message: 'Visitor auto-approved via face recognition',
            data: log,
            faceMatched: true,
            autoApproved: true,
            matchedPerson: { name: knownPerson.name, relation: knownPerson.relation },
          });
        }

        if (knownPerson && knownPerson.isActive) {
          log.matchedPersonId = knownPerson._id;
          await log.save();
          faceResult.knownPersonName = knownPerson.name;
          faceResult.knownPersonRelation = knownPerson.relation;
        }
      }

      await log.save();
    }

    const io = req.app.get('io');
    if (io) {
      const socketPayload = {
        visitorId: log._id,
        visitorName,
        purpose,
        guardName: req.user.name,
        flatNumber: flatNumber.toUpperCase(),
        timestamp: new Date(),
        photoUrl,
        faceMatched: faceResult?.matched || false,
      };
      io.to(`${req.user.societyCode}_${flatNumber.toUpperCase()}`).emit('incoming_visitor', socketPayload);
    }

    if (member && member.pushToken) {
      const host = `${req.protocol}://${req.get('host')}`;
      sendPushToUsers([member], {
        title: 'Visitor at Gate!',
        body: `${visitorName} wants to visit ${flatNumber.toUpperCase()} · ${purpose}`,
        image: photoUrl ? `${host}${photoUrl}` : undefined,
        data: { visitorId: log._id.toString(), type: 'incoming_visitor', flatNumber: flatNumber.toUpperCase() },
      });
    }

    res.status(201).json({
      success: true,
      message: 'Visitor request sent',
      data: log,
      faceMatched: faceResult?.matched || false,
      faceInfo: faceResult?.matched ? { name: faceResult.knownPersonName, relation: faceResult.knownPersonRelation } : null,
    });
  } catch (error) {
    console.error('Visitor request error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.put('/decide/:logId', protect, authorize('member'), async (req, res) => {
  try {
    const { decision } = req.body;

    if (!['approved', 'denied'].includes(decision)) {
      return res.status(400).json({ success: false, message: 'Decision must be approved or denied' });
    }

    const log = await VisitorLog.findOne({
      _id: req.params.logId,
      flatNumber: req.user.flatNumber,
      societyCode: req.user.societyCode,
      status: 'pending',
    });

    if (!log) {
      return res.status(404).json({ success: false, message: 'Visitor request not found or already decided' });
    }

    log.status = decision;
    log.memberId = req.user._id;
    log.decidedAt = new Date();
    await log.save();

    const io = req.app.get('io');
    if (io) {
      io.to(`${req.user.societyCode}_guards`).emit('visitor_decision', {
        visitorId: log._id,
        decision,
        residentName: req.user.name,
        flatNumber: req.user.flatNumber,
        visitorName: log.visitorName,
        timestamp: new Date(),
      });
    }

    const societyGuards = await User.find({
      societyCode: req.user.societyCode,
      role: 'guard',
      status: 'approved',
      pushToken: { $ne: null },
    });

    if (societyGuards.length > 0) {
      sendPushToUsers(societyGuards, {
        title: `Entry ${decision === 'approved' ? 'Approved' : 'Denied'}`,
        body: `${req.user.name} (${req.user.flatNumber}) ${decision === 'approved' ? 'allowed' : 'denied'} entry for ${log.visitorName}`,
        data: { visitorId: log._id.toString(), type: 'visitor_decision', decision },
      });
    }

    res.json({ success: true, message: `Entry ${decision}`, data: log });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/logs', protect, async (req, res) => {
  try {
    const { page = 1, limit = 20, status, date } = req.query;
    const query = { societyCode: req.user.societyCode };

    if (req.user.role === 'member') {
      query.flatNumber = req.user.flatNumber;
    }

    if (status) query.status = status;

    if (date) {
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);
      query.createdAt = { $gte: start, $lte: end };
    }

    const logs = await VisitorLog.find(query)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await VisitorLog.countDocuments(query);

    res.json({
      success: true,
      data: logs,
      pagination: { total, page: Number(page), pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/pending', protect, authorize('member'), async (req, res) => {
  try {
    const pending = await VisitorLog.find({
      societyCode: req.user.societyCode,
      flatNumber: req.user.flatNumber,
      status: 'pending',
    }).sort({ createdAt: -1 });

    res.json({ success: true, data: pending });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/guard-active', protect, authorize('guard'), async (req, res) => {
  try {
    const active = await VisitorLog.find({
      societyCode: req.user.societyCode,
      guardId: req.user._id,
      status: { $in: ['pending', 'auto_approved'] },
    }).sort({ createdAt: -1 });

    res.json({ success: true, data: active });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/stats', protect, async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const query = { societyCode: req.user.societyCode, createdAt: { $gte: today } };

    if (req.user.role === 'guard') query.guardId = req.user._id;
    if (req.user.role === 'member') query.flatNumber = req.user.flatNumber;

    const [total, approved, denied, pending] = await Promise.all([
      VisitorLog.countDocuments(query),
      VisitorLog.countDocuments({ ...query, status: { $in: ['approved', 'auto_approved'] } }),
      VisitorLog.countDocuments({ ...query, status: 'denied' }),
      VisitorLog.countDocuments({ ...query, status: 'pending' }),
    ]);

    res.json({ success: true, data: { total, approved, denied, pending } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/match-face', protect, authorize('guard'), async (req, res) => {
  try {
    const { photoBase64 } = req.body;
    if (!photoBase64) {
      return res.status(400).json({ success: false, message: 'photoBase64 is required' });
    }

    const result = await faceClient.matchFace(photoBase64, req.user.societyCode);

    if (result && result.matched && result.personId) {
      const knownPerson = await KnownPerson.findById(result.personId);
      if (knownPerson && knownPerson.isActive) {
        return res.json({
          success: true,
          matched: true,
          name: knownPerson.name,
          flatNumber: knownPerson.flatNumber,
          relation: knownPerson.relation,
          personId: knownPerson._id,
          confidence: result.confidence,
        });
      }
    }

    res.json({ success: true, matched: false });
  } catch (error) {
    console.error('Face match error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});


module.exports = router;
