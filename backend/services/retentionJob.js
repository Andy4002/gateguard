const VisitorLog = require('../models/VisitorLog');

const RETENTION_DAYS = {
  delivery: 7,
  service: 30,
};

const cleanupExpired = async () => {
  try {
    const now = new Date();

    const expiredPending = await VisitorLog.updateMany(
      { status: 'pending', expiresAt: { $lte: now } },
      { status: 'expired' }
    );

    let deliveryDeleted = 0;
    let serviceDeleted = 0;

    const deliveryCutoff = new Date(now.getTime() - RETENTION_DAYS.delivery * 24 * 60 * 60 * 1000);
    const delRes = await VisitorLog.deleteMany({
      retentionCategory: 'delivery',
      createdAt: { $lte: deliveryCutoff },
      status: { $in: ['approved', 'denied', 'expired'] },
    });
    deliveryDeleted = delRes.deletedCount;

    const serviceCutoff = new Date(now.getTime() - RETENTION_DAYS.service * 24 * 60 * 60 * 1000);
    const svcRes = await VisitorLog.deleteMany({
      retentionCategory: 'service',
      createdAt: { $lte: serviceCutoff },
      status: { $in: ['approved', 'denied', 'expired'] },
    });
    serviceDeleted = svcRes.deletedCount;

    console.log(
      `🧹 Retention cleanup: ${expiredPending.modifiedCount} expired pending | ${deliveryDeleted} delivery (7d) | ${serviceDeleted} service (30d) removed`
    );
  } catch (err) {
    console.error('Retention cleanup error:', err.message);
  }
};

const startRetentionJob = () => {
  const interval = 6 * 60 * 60 * 1000;
  cleanupExpired();
  setInterval(cleanupExpired, interval);
  console.log('🕐 Retention cleanup job started (every 6 hours)');
};

module.exports = { startRetentionJob, cleanupExpired };
