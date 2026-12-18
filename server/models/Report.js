const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reporterName: {
      type: String,
      trim: true,
      default: 'Anonymous Driver',
    },
    parkingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ParkingLocation',
      required: [true, 'Please select a parking location'],
    },
    reportType: {
      type: String,
      enum: [
        'incorrect-availability',
        'blocked-entrance',
        'illegal-parking',
        'incorrect-location',
      ],
      required: [true, 'Report type is required'],
    },
    description: {
      type: String,
      required: [true, 'Please provide a brief description'],
      trim: true,
      maxlength: [800, 'Description cannot exceed 800 characters'],
    },
    status: {
      type: String,
      enum: ['pending', 'reviewed', 'resolved', 'rejected'],
      default: 'pending',
    },
    adminNote: {
      type: String,
      trim: true,
      default: '',
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

module.exports = mongoose.model('Report', reportSchema);
