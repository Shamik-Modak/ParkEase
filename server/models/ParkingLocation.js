const mongoose = require('mongoose');
const crypto = require('crypto');

const generateQrToken = () => `PK-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;

const parkingLocationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Parking location name is required'],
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
      required: [true, 'Area is required'],
      trim: true,
      index: true,
    },
    zoneType: {
      type: String,
      enum: ['side-lane', 'main-road'],
      default: 'side-lane',
    },
    description: {
      type: String,
      trim: true,
      default: '',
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
    entranceLatitude: {
      type: Number,
      min: -90,
      max: 90,
    },
    entranceLongitude: {
      type: Number,
      min: -180,
      max: 180,
    },
    totalCapacity: {
      type: Number,
      required: [true, 'Total capacity is required'],
      min: [1, 'Total capacity must be at least 1'],
    },
    occupiedSpaces: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Occupied spaces cannot be negative'],
    },
    availableSpaces: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Available spaces cannot be negative'],
    },
    allowedVehicleTypes: {
      type: [String],
      enum: ['two-wheeler', 'car', 'auto', 'van'],
      default: ['two-wheeler', 'car'],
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
    parkingCharges: {
      isFree: { type: Boolean, default: true },
      hourlyRate: { type: Number, default: 0, min: 0 },
      note: { type: String, trim: true, default: 'Free demonstration parking zone' },
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'temporarily-unavailable'],
      default: 'active',
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    availabilityKnown: {
      type: Boolean,
      default: true,
    },
    isDemoData: {
      type: Boolean,
      default: true,
    },
    partnerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    qrToken: {
      type: String,
      unique: true,
      default: generateQrToken,
    },
    lastUpdated: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

parkingLocationSchema.virtual('availabilityStatus').get(function getAvailabilityStatus() {
  if (this.status === 'temporarily-unavailable' || this.status === 'inactive' || !this.availabilityKnown) {
    return 'unknown';
  }
  if (this.availableSpaces <= 0) {
    return 'full';
  }
  const ratio = this.availableSpaces / Math.max(this.totalCapacity, 1);
  if (ratio <= 0.25 || this.availableSpaces <= 3) {
    return 'limited';
  }
  return 'available';
});

parkingLocationSchema.pre('validate', function syncSpaces(next) {
  if (this.entranceLatitude === undefined || this.entranceLatitude === null) {
    this.entranceLatitude = this.latitude;
  }
  if (this.entranceLongitude === undefined || this.entranceLongitude === null) {
    this.entranceLongitude = this.longitude;
  }
  if (this.occupiedSpaces > this.totalCapacity) {
    return next(new Error('Occupied spaces cannot exceed total capacity'));
  }
  this.availableSpaces = Math.max(0, this.totalCapacity - this.occupiedSpaces);
  if (!this.qrToken) {
    this.qrToken = generateQrToken();
  }
  next();
});

parkingLocationSchema.statics.generateQrToken = generateQrToken;

module.exports = mongoose.model('ParkingLocation', parkingLocationSchema);
