const mongoose = require('mongoose');

const knownPersonSchema = new mongoose.Schema(
  {
    societyCode: {
      type: String,
      required: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    relation: {
      type: String,
      enum: ['family', 'guest', 'staff', 'technician', 'worker', 'other'],
      required: [true, 'Relation is required'],
    },
    flatNumber: {
      type: String,
      required: [true, 'Flat number is required'],
      uppercase: true,
    },
    faceImagePath: {
      type: String,
      default: null,
    },
    faceEncoding: {
      type: [Number],
      default: null,
    },
    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isAutoAccess: {
      type: Boolean,
      default: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

knownPersonSchema.index({ societyCode: 1, flatNumber: 1 });
knownPersonSchema.index({ societyCode: 1, isActive: 1 });

module.exports = mongoose.model('KnownPerson', knownPersonSchema);
