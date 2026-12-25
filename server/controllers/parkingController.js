const ParkingLocation = require('../models/ParkingLocation');
const ParkingSession = require('../models/ParkingSession');
const { serializeParking, asyncHandler } = require('../utils/helpers');
const { emitEvent } = require('../services/socketService');

const getApprovedParkings = asyncHandler(async (req, res) => {
  const {
    search,
    area,
    vehicleType,
    status,
    freeOnly,
    zoneType,
    assisted,
    lat,
    lng,
    sortBy = 'distance',
  } = req.query;

  const query = {
    verificationStatus: 'approved',
    status: { $ne: 'inactive' },
  };

  if (area && area !== 'all') {
    query.area = new RegExp(`^${area.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  }

  if (vehicleType && vehicleType !== 'all') {
    query.allowedVehicleTypes = vehicleType;
  }

  if (zoneType && ['side-lane', 'main-road'].includes(zoneType)) {
    query.zoneType = zoneType;
  }

  if (freeOnly === 'true') {
    query['parkingCharges.isFree'] = true;
  }

  if (search && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    query.$or = [
      { name: regex },
      { address: regex },
      { area: regex },
      { description: regex },
    ];
  }

  const refLat = lat !== undefined && lat !== '' ? parseFloat(lat) : 21.1458; // Default Nagpur central ref
  const refLng = lng !== undefined && lng !== '' ? parseFloat(lng) : 79.0882;

  const locations = await ParkingLocation.find(query)
    .populate('partnerId', 'name email phone')
    .sort({ lastUpdated: -1 });

  let result = locations.map((loc) => serializeParking(loc, refLat, refLng));

  if (status && status !== 'all') {
    result = result.filter((loc) => loc.availabilityStatus === status);
  }

  if (assisted === 'true') {
    // Assisted Mode:
    // 1. Keep open spots (>= 1 free space and active) ahead of full/unavailable spots.
    //    Any open spot (whether 2 free or 20 free) is treated equally so capacity never beats closeness.
    // 2. Prioritize nearest distance / shortest walk first.
    // 3. Break distance ties by wheelchair accessibility, step-free access, then available spaces.
    const isOpen = (loc) =>
      loc.status === 'active' && loc.availabilityStatus !== 'unknown' && loc.availableSpaces > 0;
    result.sort((a, b) => {
      const aOpen = isOpen(a) ? 1 : 0;
      const bOpen = isOpen(b) ? 1 : 0;
      if (aOpen !== bOpen) return bOpen - aOpen;

      const distDiff = (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999);
      if (Math.abs(distDiff) > 0.001) return distDiff;

      const aWheel = a.wheelchairAccessible ? 1 : 0;
      const bWheel = b.wheelchairAccessible ? 1 : 0;
      if (aWheel !== bWheel) return bWheel - aWheel;

      const aStep = a.stepFreeAccess ? 1 : 0;
      const bStep = b.stepFreeAccess ? 1 : 0;
      if (aStep !== bStep) return bStep - aStep;

      return b.availableSpaces - a.availableSpaces;
    });
  } else if (sortBy === 'available') {
    result.sort((a, b) => b.availableSpaces - a.availableSpaces || (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
  } else if (sortBy === 'walking') {
    result.sort((a, b) => (a.walkingMeters ?? 99999) - (b.walkingMeters ?? 99999));
  } else {
    result.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
  }

  res.json({
    success: true,
    count: result.length,
    referencePoint: { lat: refLat, lng: refLng },
    data: result,
  });
});

const getParkingById = asyncHandler(async (req, res) => {
  const { lat, lng } = req.query;
  const location = await ParkingLocation.findById(req.params.id).populate('partnerId', 'name phone email');

  if (!location) {
    return res.status(404).json({ success: false, message: 'Parking location not found.' });
  }

  // Only expose unapproved/inactive locations to admin or the assigned partner
  const isAdmin = req.user && req.user.role === 'admin';
  const isAssignedPartner =
    req.user && req.user.role === 'partner' && location.partnerId && String(location.partnerId._id) === String(req.user._id);

  if (location.verificationStatus !== 'approved' && !isAdmin && !isAssignedPartner) {
    return res.status(404).json({ success: false, message: 'Parking location is not approved or publicly available.' });
  }

  const refLat = lat !== undefined && lat !== '' ? parseFloat(lat) : null;
  const refLng = lng !== undefined && lng !== '' ? parseFloat(lng) : null;

  res.json({
    success: true,
    data: serializeParking(location, refLat, refLng),
  });
});

const getAvailability = asyncHandler(async (req, res) => {
  const location = await ParkingLocation.findById(req.params.id);
  if (!location) {
    return res.status(404).json({ success: false, message: 'Parking location not found.' });
  }
  const serialized = serializeParking(location);
  res.json({
    success: true,
    data: {
      _id: serialized._id,
      name: serialized.name,
      totalCapacity: serialized.totalCapacity,
      occupiedSpaces: serialized.occupiedSpaces,
      availableSpaces: serialized.availableSpaces,
      availabilityStatus: serialized.availabilityStatus,
      utilizationPercent: serialized.utilizationPercent,
      status: serialized.status,
      availabilityKnown: serialized.availabilityKnown,
      lastUpdated: serialized.lastUpdated,
    },
  });
});

const getPartnerParkings = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { partnerId: req.user._id };
  const locations = await ParkingLocation.find(filter)
    .populate('partnerId', 'name email phone')
    .sort({ area: 1, name: 1 });

  const serialized = locations.map((loc) => serializeParking(loc));
  const ids = locations.map((l) => l._id);

  const recentSessions = await ParkingSession.find({ parkingId: { $in: ids } })
    .populate('parkingId', 'name area')
    .populate('userId', 'name')
    .sort({ entryTime: -1 })
    .limit(20);

  const totalCapacity = serialized.reduce((sum, l) => sum + l.totalCapacity, 0);
  const occupiedSpaces = serialized.reduce((sum, l) => sum + l.occupiedSpaces, 0);
  const availableSpaces = serialized.reduce((sum, l) => sum + l.availableSpaces, 0);

  res.json({
    success: true,
    summary: {
      locationCount: serialized.length,
      totalCapacity,
      occupiedSpaces,
      availableSpaces,
      utilizationPercent: totalCapacity > 0 ? Math.round((occupiedSpaces / totalCapacity) * 100) : 0,
    },
    data: serialized,
    recentSessions,
  });
});

const createParking = asyncHandler(async (req, res) => {
  const {
    name,
    address,
    area,
    zoneType,
    description,
    latitude,
    longitude,
    entranceLatitude,
    entranceLongitude,
    totalCapacity,
    occupiedSpaces,
    allowedVehicleTypes,
    parkingCharges,
    status,
    verificationStatus,
    partnerId,
    isDemoData,
    wheelchairAccessible,
    stepFreeAccess,
    accessibilityFacilities,
  } = req.body;

  if (!name || !address || !area || latitude === undefined || longitude === undefined || !totalCapacity) {
    return res.status(400).json({
      success: false,
      message: 'Name, address, area, coordinates, and total capacity are required.',
    });
  }

  const capacityNum = Number(totalCapacity);
  const occupiedNum = Math.max(0, Math.min(Number(occupiedSpaces || 0), capacityNum));

  if (Number.isNaN(capacityNum) || capacityNum < 1) {
    return res.status(400).json({ success: false, message: 'Total capacity must be a positive number.' });
  }

  const isAdmin = req.user.role === 'admin';
  const doc = await ParkingLocation.create({
    name: name.trim(),
    address: address.trim(),
    area: area.trim(),
    zoneType: zoneType === 'main-road' ? 'main-road' : 'side-lane',
    description: (description || '').trim(),
    latitude: Number(latitude),
    longitude: Number(longitude),
    entranceLatitude: entranceLatitude !== undefined && entranceLatitude !== '' ? Number(entranceLatitude) : Number(latitude),
    entranceLongitude: entranceLongitude !== undefined && entranceLongitude !== '' ? Number(entranceLongitude) : Number(longitude),
    totalCapacity: capacityNum,
    occupiedSpaces: occupiedNum,
    availableSpaces: capacityNum - occupiedNum,
    allowedVehicleTypes: Array.isArray(allowedVehicleTypes) && allowedVehicleTypes.length
      ? allowedVehicleTypes
      : ['two-wheeler', 'car'],
    parkingCharges: {
      isFree: parkingCharges?.isFree !== undefined ? Boolean(parkingCharges.isFree) : true,
      hourlyRate: Number(parkingCharges?.hourlyRate || 0),
      note: (parkingCharges?.note || '').trim() || 'Free parking zone',
    },
    status: isAdmin && ['active', 'inactive', 'temporarily-unavailable'].includes(status) ? status : 'active',
    verificationStatus: isAdmin && ['pending', 'approved', 'rejected'].includes(verificationStatus)
      ? verificationStatus
      : 'pending',
    partnerId: isAdmin ? (partnerId || null) : req.user._id,
    isDemoData: isDemoData !== undefined ? Boolean(isDemoData) : false,
    wheelchairAccessible: Boolean(wheelchairAccessible),
    stepFreeAccess: Boolean(stepFreeAccess),
    accessibilityFacilities: Array.isArray(accessibilityFacilities)
      ? accessibilityFacilities.map((f) => String(f).trim()).filter(Boolean)
      : [],
    lastUpdated: new Date(),
  });

  const populated = await ParkingLocation.findById(doc._id).populate('partnerId', 'name email phone');
  const serialized = serializeParking(populated);
  emitEvent('parking:created', serialized);

  res.status(201).json({
    success: true,
    message: 'Parking location added successfully.',
    data: serialized,
  });
});

const updateParking = asyncHandler(async (req, res) => {
  const existing = await ParkingLocation.findById(req.params.id);
  if (!existing) {
    return res.status(404).json({ success: false, message: 'Parking location not found.' });
  }

  const isAdmin = req.user.role === 'admin';
  const isOwner = req.user.role === 'partner' && existing.partnerId && String(existing.partnerId) === String(req.user._id);
  if (!isAdmin && !isOwner) {
    return res.status(403).json({ success: false, message: 'Not authorized to edit this parking location.' });
  }

  const updatableFields = isAdmin
    ? [
        'name', 'address', 'area', 'zoneType', 'description',
        'latitude', 'longitude', 'entranceLatitude', 'entranceLongitude',
        'totalCapacity', 'occupiedSpaces', 'allowedVehicleTypes',
        'parkingCharges', 'status', 'verificationStatus', 'partnerId',
        'availabilityKnown', 'isDemoData',
        'wheelchairAccessible', 'stepFreeAccess', 'accessibilityFacilities',
      ]
    : ['description', 'occupiedSpaces', 'status', 'availabilityKnown'];

  updatableFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      if (field === 'partnerId' && req.body[field] === '') {
        existing[field] = null;
      } else {
        existing[field] = req.body[field];
      }
    }
  });

  if (existing.totalCapacity < 1) {
    return res.status(400).json({ success: false, message: 'Total capacity must be at least 1.' });
  }

  if (existing.occupiedSpaces < 0 || existing.occupiedSpaces > existing.totalCapacity) {
    return res.status(400).json({
      success: false,
      message: `Occupied spaces must be between 0 and ${existing.totalCapacity}.`,
    });
  }

  existing.availableSpaces = existing.totalCapacity - existing.occupiedSpaces;
  existing.lastUpdated = new Date();
  await existing.save();

  const populated = await ParkingLocation.findById(existing._id).populate('partnerId', 'name email phone');
  const serialized = serializeParking(populated);
  emitEvent('parking:updated', serialized);

  res.json({
    success: true,
    message: 'Parking location updated.',
    data: serialized,
  });
});

const updateAvailability = asyncHandler(async (req, res) => {
  const { action, occupiedSpaces, status, availabilityKnown } = req.body;
  const location = await ParkingLocation.findById(req.params.id);

  if (!location) {
    return res.status(404).json({ success: false, message: 'Parking location not found.' });
  }

  const isAdmin = req.user.role === 'admin';
  const isOwner = req.user.role === 'partner' && location.partnerId && String(location.partnerId) === String(req.user._id);
  if (!isAdmin && !isOwner) {
    return res.status(403).json({
      success: false,
      message: 'You can only update availability for your assigned parking locations.',
    });
  }

  let updatedDoc = null;

  if (action === 'increment') {
    updatedDoc = await ParkingLocation.findOneAndUpdate(
      {
        _id: location._id,
        availableSpaces: { $gt: 0 },
      },
      {
        $inc: { occupiedSpaces: 1, availableSpaces: -1 },
        $set: { lastUpdated: new Date(), availabilityKnown: true },
      },
      { new: true }
    ).populate('partnerId', 'name email phone');

    if (!updatedDoc) {
      return res.status(409).json({
        success: false,
        message: 'Parking is already full. Cannot add another vehicle.',
      });
    }
  } else if (action === 'decrement') {
    updatedDoc = await ParkingLocation.findOneAndUpdate(
      {
        _id: location._id,
        occupiedSpaces: { $gt: 0 },
      },
      {
        $inc: { occupiedSpaces: -1, availableSpaces: 1 },
        $set: { lastUpdated: new Date(), availabilityKnown: true },
      },
      { new: true }
    ).populate('partnerId', 'name email phone');

    if (!updatedDoc) {
      return res.status(409).json({
        success: false,
        message: 'Occupied spaces is already 0.',
      });
    }
  } else if (occupiedSpaces !== undefined) {
    const newOccupied = Number(occupiedSpaces);
    if (Number.isNaN(newOccupied) || newOccupied < 0 || newOccupied > location.totalCapacity) {
      return res.status(400).json({
        success: false,
        message: `Occupied spaces must be between 0 and ${location.totalCapacity}.`,
      });
    }
    const setPayload = {
      occupiedSpaces: newOccupied,
      availableSpaces: location.totalCapacity - newOccupied,
      availabilityKnown: availabilityKnown !== undefined ? Boolean(availabilityKnown) : true,
      lastUpdated: new Date(),
    };
    if (status && ['active', 'temporarily-unavailable'].includes(status)) {
      setPayload.status = status;
    }
    updatedDoc = await ParkingLocation.findByIdAndUpdate(location._id, { $set: setPayload }, { new: true }).populate(
      'partnerId',
      'name email phone'
    );
  } else if (status && ['active', 'temporarily-unavailable'].includes(status)) {
    const setPayload = { status, lastUpdated: new Date() };
    if (availabilityKnown !== undefined) {
      setPayload.availabilityKnown = Boolean(availabilityKnown);
    }
    if (status === 'active' && availabilityKnown === undefined) {
      setPayload.availabilityKnown = true;
    }
    updatedDoc = await ParkingLocation.findByIdAndUpdate(location._id, { $set: setPayload }, { new: true }).populate(
      'partnerId',
      'name email phone'
    );
  } else if (availabilityKnown !== undefined) {
    updatedDoc = await ParkingLocation.findByIdAndUpdate(
      location._id,
      { $set: { availabilityKnown: Boolean(availabilityKnown), lastUpdated: new Date() } },
      { new: true }
    ).populate('partnerId', 'name email phone');
  } else {
    return res.status(400).json({ success: false, message: 'No valid update action provided.' });
  }

  const serialized = serializeParking(updatedDoc);
  emitEvent('parking:updated', serialized);

  res.json({
    success: true,
    message: 'Availability updated in real time.',
    data: serialized,
  });
});

const deleteParking = asyncHandler(async (req, res) => {
  const deleted = await ParkingLocation.findByIdAndDelete(req.params.id);
  if (!deleted) {
    return res.status(404).json({ success: false, message: 'Parking location not found.' });
  }
  emitEvent('parking:deleted', { _id: deleted._id });
  res.json({
    success: true,
    message: 'Parking location removed.',
  });
});

module.exports = {
  getApprovedParkings,
  getParkingById,
  getAvailability,
  getPartnerParkings,
  createParking,
  updateParking,
  updateAvailability,
  deleteParking,
};
