const DropOffPoint = require('../models/DropOffPoint');
const { haversineDistanceKm, estimateWalking, asyncHandler } = require('../utils/helpers');
const { getTrafficLevel, getTrafficScoreBonus, VALID_TRAFFIC_LEVELS } = require('../services/trafficService');
const { emitEvent } = require('../services/socketService');

const VALID_STATUSES = ['Available', 'Occupied', 'Unavailable'];
const VALID_VEHICLES = ['two-wheeler', 'car', 'auto', 'van'];

const serializeDropOff = (doc, refLat = null, refLng = null) => {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const trafficLevel = getTrafficLevel(obj);
  const result = {
    ...obj,
    trafficLevel,
  };

  if (refLat !== null && refLng !== null && !Number.isNaN(refLat) && !Number.isNaN(refLng)) {
    const distanceKm = haversineDistanceKm(refLat, refLng, obj.latitude, obj.longitude);
    const { walkingKm, walkingMeters, walkingMinutes } = estimateWalking(distanceKm);
    result.distanceKm = distanceKm;
    result.distanceMeters = Math.round(distanceKm * 1000);
    result.walkingKm = walkingKm;
    result.walkingMeters = walkingMeters;
    result.walkingMinutes = walkingMinutes;
  }

  return result;
};

/**
 * Deterministic weighted scoring for Smart Drop-off Recommendation (no AI/ML).
 * Priority order:
 * 1. Mandatory: verified === true, verificationStatus === 'approved', legallyPermitted === true
 * 2. Excluded from recommendation: status === 'Unavailable' (and vehicle type mismatch if specified)
 * 3. Availability (essential): Available (30 pts) vs Occupied (6 pts)
 * 4. Distance from destination (high priority): up to 40 pts (closer = higher)
 * 5. Safety & accessibility: wheelchairAccessible (12 pts) + stepFreeAccess (6 pts)
 * 6. Traffic condition (additional factor only): Low (+12), Medium (+6), Unknown (+5 neutral), High (0)
 */
const scoreDropOff = (item) => {
  const availabilityScore = item.status === 'Available' ? 30 : item.status === 'Occupied' ? 6 : 0;

  // Distance score decays smoothly from 40 pts (0m) to 0 pts (>=2km)
  const distMeters = item.distanceMeters ?? 2000;
  const distanceScore = Math.max(0, Math.round(40 * (1 - Math.min(distMeters, 2000) / 2000)));

  const accessibilityScore =
    (item.wheelchairAccessible ? 12 : 0) + (item.stepFreeAccess ? 6 : 0);

  const trafficScore = getTrafficScoreBonus(item.trafficLevel);

  const totalScore = availabilityScore + distanceScore + accessibilityScore + trafficScore;

  const reasons = [];
  if (item.verified) reasons.push('Verified & permitted');
  if (item.status === 'Available') reasons.push('Available now');
  if (item.wheelchairAccessible) reasons.push('Wheelchair accessible');
  if (item.stepFreeAccess) reasons.push('Step-free access');
  if (distMeters <= 350) reasons.push('Short walk to destination');
  if (item.trafficLevel === 'Low') reasons.push('Low traffic');

  return {
    ...item,
    recommendationScore: totalScore,
    recommendationReasons: reasons,
  };
};

// PUBLIC: Only verified, approved, legally permitted drop-off points
const getVerifiedDropOffs = asyncHandler(async (req, res) => {
  const { lat, lng, area, vehicleType, accessibleOnly } = req.query;

  const query = {
    verified: true,
    verificationStatus: 'approved',
    legallyPermitted: true,
  };

  if (area && area !== 'all') {
    query.area = new RegExp(`^${area.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  }
  if (vehicleType && vehicleType !== 'all' && VALID_VEHICLES.includes(vehicleType)) {
    query.permittedVehicleTypes = vehicleType;
  }
  if (accessibleOnly === 'true') {
    query.wheelchairAccessible = true;
  }

  const refLat = lat !== undefined && lat !== '' ? parseFloat(lat) : 21.1458;
  const refLng = lng !== undefined && lng !== '' ? parseFloat(lng) : 79.0882;

  const docs = await DropOffPoint.find(query).sort({ updatedAt: -1 });
  const scored = docs
    .map((doc) => serializeDropOff(doc, refLat, refLng))
    .map(scoreDropOff)
    .sort((a, b) => {
      // Push Unavailable to the bottom while still displaying its status
      const aAvail = a.status === 'Unavailable' ? 0 : 1;
      const bAvail = b.status === 'Unavailable' ? 0 : 1;
      if (aAvail !== bAvail) return bAvail - aAvail;
      return b.recommendationScore - a.recommendationScore || (a.distanceMeters ?? 99999) - (b.distanceMeters ?? 99999);
    });

  const eligibleTop = scored.find((d) => d.status !== 'Unavailable' && d.verified) || null;

  res.json({
    success: true,
    count: scored.length,
    recommendedId: eligibleTop ? eligibleTop._id : null,
    recommended: eligibleTop,
    referencePoint: { lat: refLat, lng: refLng },
    data: scored,
  });
});

// PUBLIC: Dedicated recommendation endpoint returning the best verified drop-off point + ranked list
const recommendDropOff = asyncHandler(async (req, res) => {
  const { lat, lng, vehicleType, requireWheelchair } = req.query;

  const refLat = lat !== undefined && lat !== '' ? parseFloat(lat) : 21.1458;
  const refLng = lng !== undefined && lng !== '' ? parseFloat(lng) : 79.0882;

  if (Number.isNaN(refLat) || Number.isNaN(refLng)) {
    return res.status(400).json({ success: false, message: 'Valid destination latitude and longitude are required.' });
  }

  const query = {
    verified: true,
    verificationStatus: 'approved',
    legallyPermitted: true,
    status: { $ne: 'Unavailable' },
  };

  if (vehicleType && vehicleType !== 'all' && VALID_VEHICLES.includes(vehicleType)) {
    query.permittedVehicleTypes = vehicleType;
  }
  if (requireWheelchair === 'true') {
    query.wheelchairAccessible = true;
  }

  const docs = await DropOffPoint.find(query);
  const ranked = docs
    .map((doc) => serializeDropOff(doc, refLat, refLng))
    .map(scoreDropOff)
    .sort((a, b) => b.recommendationScore - a.recommendationScore || (a.distanceMeters ?? 99999) - (b.distanceMeters ?? 99999));

  res.json({
    success: true,
    referencePoint: { lat: refLat, lng: refLng },
    recommended: ranked[0] || null,
    alternatives: ranked.slice(1, 5),
    count: ranked.length,
  });
});

// ADMIN: List all drop-off points (including pending/rejected)
const getAllDropOffsAdmin = asyncHandler(async (req, res) => {
  const docs = await DropOffPoint.find().sort({ createdAt: -1 });
  res.json({
    success: true,
    count: docs.length,
    data: docs.map((d) => serializeDropOff(d)),
  });
});

// ADMIN: Create drop-off point
const createDropOff = asyncHandler(async (req, res) => {
  const {
    name,
    address,
    area,
    latitude,
    longitude,
    status,
    trafficLevel,
    permittedVehicleTypes,
    wheelchairAccessible,
    stepFreeAccess,
    accessibilityFacilities,
    verificationStatus,
    verified,
    legallyPermitted,
    isDemoData,
    description,
  } = req.body;

  if (!name || !address || latitude === undefined || longitude === undefined) {
    return res.status(400).json({
      success: false,
      message: 'Name, address, latitude, and longitude are required.',
    });
  }

  const latNum = Number(latitude);
  const lngNum = Number(longitude);
  if (Number.isNaN(latNum) || latNum < -90 || latNum > 90 || Number.isNaN(lngNum) || lngNum < -180 || lngNum > 180) {
    return res.status(400).json({ success: false, message: 'Invalid latitude or longitude coordinates.' });
  }

  const verStatus = ['pending', 'approved', 'rejected'].includes(verificationStatus)
    ? verificationStatus
    : verified === true
    ? 'approved'
    : 'pending';

  const vehicles = Array.isArray(permittedVehicleTypes)
    ? permittedVehicleTypes.filter((v) => VALID_VEHICLES.includes(v))
    : ['car', 'auto'];

  const doc = await DropOffPoint.create({
    name: name.trim(),
    address: address.trim(),
    area: (area || 'Sitabuldi').trim(),
    latitude: latNum,
    longitude: lngNum,
    status: VALID_STATUSES.includes(status) ? status : 'Available',
    trafficLevel: VALID_TRAFFIC_LEVELS.includes(trafficLevel) ? trafficLevel : 'Unknown',
    permittedVehicleTypes: vehicles.length ? vehicles : ['car', 'auto'],
    wheelchairAccessible: Boolean(wheelchairAccessible),
    stepFreeAccess: Boolean(stepFreeAccess),
    accessibilityFacilities: Array.isArray(accessibilityFacilities)
      ? accessibilityFacilities.map((f) => String(f).trim()).filter(Boolean)
      : [],
    verificationStatus: verStatus,
    verified: verStatus === 'approved',
    legallyPermitted: legallyPermitted !== undefined ? Boolean(legallyPermitted) : true,
    isDemoData: isDemoData !== undefined ? Boolean(isDemoData) : false,
    description: (description || '').trim(),
  });

  const serialized = serializeDropOff(doc);
  emitEvent('dropoff:created', serialized);

  res.status(201).json({
    success: true,
    message: 'Drop-off point added successfully.',
    data: serialized,
  });
});

// ADMIN: Update drop-off point
const updateDropOff = asyncHandler(async (req, res) => {
  const doc = await DropOffPoint.findById(req.params.id);
  if (!doc) {
    return res.status(404).json({ success: false, message: 'Drop-off point not found.' });
  }

  const allowed = [
    'name',
    'address',
    'area',
    'latitude',
    'longitude',
    'status',
    'trafficLevel',
    'permittedVehicleTypes',
    'wheelchairAccessible',
    'stepFreeAccess',
    'accessibilityFacilities',
    'verificationStatus',
    'legallyPermitted',
    'isDemoData',
    'description',
  ];

  allowed.forEach((field) => {
    if (req.body[field] !== undefined) {
      if (field === 'status' && !VALID_STATUSES.includes(req.body[field])) return;
      if (field === 'trafficLevel' && !VALID_TRAFFIC_LEVELS.includes(req.body[field])) return;
      if (field === 'verificationStatus' && !['pending', 'approved', 'rejected'].includes(req.body[field])) return;
      if (field === 'permittedVehicleTypes') {
        const filtered = Array.isArray(req.body[field])
          ? req.body[field].filter((v) => VALID_VEHICLES.includes(v))
          : [];
        if (filtered.length) doc[field] = filtered;
        return;
      }
      doc[field] = req.body[field];
    }
  });

  await doc.save();
  const serialized = serializeDropOff(doc);
  emitEvent('dropoff:updated', serialized);

  res.json({
    success: true,
    message: 'Drop-off point updated.',
    data: serialized,
  });
});

// ADMIN: Quick update availability status and/or traffic level
const updateDropOffStatus = asyncHandler(async (req, res) => {
  const { status, trafficLevel } = req.body;
  const updates = {};

  if (status !== undefined) {
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status. Use Available, Occupied, or Unavailable.' });
    }
    updates.status = status;
  }

  if (trafficLevel !== undefined) {
    if (!VALID_TRAFFIC_LEVELS.includes(trafficLevel)) {
      return res.status(400).json({ success: false, message: 'Invalid traffic level. Use Low, Medium, High, or Unknown.' });
    }
    updates.trafficLevel = trafficLevel;
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ success: false, message: 'Provide status or trafficLevel to update.' });
  }

  const doc = await DropOffPoint.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true });
  if (!doc) {
    return res.status(404).json({ success: false, message: 'Drop-off point not found.' });
  }

  const serialized = serializeDropOff(doc);
  emitEvent('dropoff:updated', serialized);

  res.json({
    success: true,
    message: 'Drop-off status updated.',
    data: serialized,
  });
});

// ADMIN: Approve / Reject verification
const verifyDropOff = asyncHandler(async (req, res) => {
  const { verificationStatus } = req.body;
  if (!['approved', 'rejected', 'pending'].includes(verificationStatus)) {
    return res.status(400).json({ success: false, message: 'Invalid verificationStatus.' });
  }

  const doc = await DropOffPoint.findById(req.params.id);
  if (!doc) {
    return res.status(404).json({ success: false, message: 'Drop-off point not found.' });
  }

  doc.verificationStatus = verificationStatus;
  doc.verified = verificationStatus === 'approved';
  await doc.save();

  const serialized = serializeDropOff(doc);
  emitEvent('dropoff:updated', serialized);

  res.json({
    success: true,
    message: `Drop-off point marked as ${verificationStatus}.`,
    data: serialized,
  });
});

// ADMIN: Delete drop-off point
const deleteDropOff = asyncHandler(async (req, res) => {
  const deleted = await DropOffPoint.findByIdAndDelete(req.params.id);
  if (!deleted) {
    return res.status(404).json({ success: false, message: 'Drop-off point not found.' });
  }
  emitEvent('dropoff:deleted', { _id: deleted._id });
  res.json({
    success: true,
    message: 'Drop-off point deleted.',
  });
});

module.exports = {
  getVerifiedDropOffs,
  recommendDropOff,
  getAllDropOffsAdmin,
  createDropOff,
  updateDropOff,
  updateDropOffStatus,
  verifyDropOff,
  deleteDropOff,
};
