const mongoose = require('mongoose');

const dropOffPointSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Drop-off point name is required'],
      trim: true,
      maxlength: [140, 'Name cannot exceed 140 characters'],
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
    },
    area: {
      type: String,
      trim: true,
      default: 'Sitabuldi',
      index: true,
    },
    latitude: {
      type: Number,
      required: [true, 'Latitude is required'],
      min: -90,
      max: 90,
    },
    longitude: {
      type: Number,
      required: [true, 'Longitude is required'],
      min: -180,
      max: 180,
    },
    status: {
      type: String,
      enum: ['Available', 'Occupied', 'Unavailable'],
      default: 'Available',
    },
    trafficLevel: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Unknown'],
      default: 'Unknown',
    },
    permittedVehicleTypes: {
      type: [String],
      enum: ['two-wheeler', 'car', 'auto', 'van'],
      default: ['car', 'auto'],
    },
    wheelchairAccessible: {
      type: Boolean,
      default: false,
    },
    stepFreeAccess: {
      type: Boolean,
      default: false,
    },
    accessibilityFacilities: {
      type: [String],
      default: [],
    },
    verified: {
      type: Boolean,
      default: false,
      index: true,
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    legallyPermitted: {
      type: Boolean,
      default: true,
    },
    isDemoData: {
      type: Boolean,
      default: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

dropOffPointSchema.pre('validate', function syncVerification(next) {
  if (this.verificationStatus === 'approved') {
    this.verified = true;
  } else if (this.verificationStatus === 'pending' || this.verificationStatus === 'rejected') {
    this.verified = false;
  }
  next();
});

module.exports = mongoose.model('DropOffPoint', dropOffPointSchema);
