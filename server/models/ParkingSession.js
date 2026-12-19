const mongoose = require('mongoose');

const parkingSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    guestToken: {
      type: String,
      default: null,
      index: true,
    },
    parkingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ParkingLocation',
      required: [true, 'Parking location is required'],
      index: true,
    },
    vehicleType: {
      type: String,
      enum: ['two-wheeler', 'car', 'auto', 'van'],
      default: 'car',
    },
    vehicleNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    checkInMethod: {
      type: String,
      enum: ['qr', 'manual'],
      default: 'manual',
    },
    entryTime: {
      type: Date,
      default: Date.now,
    },
    plannedDurationMinutes: {
      type: Number,
      default: null,
      min: [1, 'Duration must be at least 1 minute'],
      max: [1440, 'Duration cannot exceed 24 hours'],
    },
    expectedEndTime: {
      type: Date,
      default: null,
    },
    exitTime: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['active', 'completed'],
      default: 'active',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('ParkingSession', parkingSessionSchema);
