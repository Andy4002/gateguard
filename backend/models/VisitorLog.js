const mongoose = require('mongoose');

const visitorLogSchema = new mongoose.Schema(
  {
    societyCode: {
      type: String,
      required: true,
      uppercase: true,
    },
    visitorName: {
      type: String,
      required: [true, 'Visitor name is required'],
      trim: true,
    },
    purpose: {
      type: String,
      enum: ['Guest', 'Delivery', 'Service', 'Cab', 'Other'],
      required: [true, 'Purpose is required'],
    },
    flatNumber: {
      type: String,
      required: [true, 'Flat number is required'],
      uppercase: true,
    },
    guardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    guardName: {
      type: String,
      required: true,
    },
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'denied', 'expired', 'auto_approved'],
      default: 'pending',
    },
    decidedAt: {
      type: Date,
      default: null,
    },
    visitorPhone: {
      type: String,
      default: null,
    },
    photoUrl: {
      type: String,
      default: null,
    },
    retentionCategory: {
      type: String,
      enum: ['delivery', 'service', 'guest', 'auto_access'],
      default: null,
    },
    autoAccessEntry: {
      type: Boolean,
      default: false,
    },
    expiresAt: {
      type: Date,
      default: function () {
        return new Date(Date.now() + 24 * 60 * 60 * 1000);
      },
    },
    matchedPersonId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'KnownPerson',
      default: null,
    },
  },
  { timestamps: true }
);

visitorLogSchema.pre('save', function (next) {
  const purposeMap = {
    Delivery: 'delivery',
    Cab: 'delivery',
    Service: 'service',
    Guest: 'guest',
    Other: 'guest',
  };
  if (this.isModified('purpose') || this.isNew) {
    this.retentionCategory = this.autoAccessEntry
      ? 'auto_access'
      : purposeMap[this.purpose] || 'guest';
  }
  next();
});

visitorLogSchema.index({ societyCode: 1, createdAt: -1 });
visitorLogSchema.index({ flatNumber: 1, societyCode: 1 });
visitorLogSchema.index({ status: 1, expiresAt: 1 });
visitorLogSchema.index({ guardId: 1, status: 1 });

module.exports = mongoose.model('VisitorLog', visitorLogSchema);
