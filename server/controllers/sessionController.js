const ParkingLocation = require('../models/ParkingLocation');
const ParkingSession = require('../models/ParkingSession');
const { serializeParking, asyncHandler } = require('../utils/helpers');
const { emitEvent } = require('../services/socketService');

const getSessionOwnerFilter = (req) => {
  if (req.user) {
    return { userId: req.user._id };
  }
  const guestToken = req.headers['x-guest-token'] || req.body?.guestToken || req.query?.guestToken;
  if (guestToken && typeof guestToken === 'string' && guestToken.trim().length >= 8) {
    return { guestToken: guestToken.trim() };
  }
  return null;
};

const startSession = asyncHandler(async (req, res) => {
  const {
    parkingId,
    vehicleType = 'car',
    vehicleNumber = '',
    checkInMethod = 'manual',
    guestToken,
    plannedDurationMinutes,
  } = req.body;

  if (!parkingId) {
    return res.status(400).json({ success: false, message: 'Parking location ID is required.' });
  }

  let parsedDuration = null;
  if (plannedDurationMinutes !== undefined && plannedDurationMinutes !== null && plannedDurationMinutes !== '') {
    const num = Number(plannedDurationMinutes);
    if (!Number.isFinite(num) || num < 1 || num > 1440) {
      return res.status(400).json({
        success: false,
        message: 'Parking duration must be between 1 and 1440 minutes.',
      });
    }
    parsedDuration = Math.round(num);
  }

  const ownerFilter = req.user
    ? { userId: req.user._id }
    : guestToken && typeof guestToken === 'string' && guestToken.trim().length >= 8
    ? { guestToken: guestToken.trim() }
    : null;

  if (!ownerFilter) {
    return res.status(400).json({
      success: false,
      message: 'Please sign in or allow a guest session token to record your parking.',
    });
  }

  // Prevent starting a second simultaneous active session for the same user/guest
  const existingActive = await ParkingSession.findOne({
    ...ownerFilter,
    status: 'active',
  }).populate('parkingId', 'name area');

  if (existingActive) {
    return res.status(409).json({
      success: false,
      message: `You already have an active parking session at ${existingActive.parkingId?.name || 'another location'}. Please end it first.`,
      activeSession: existingActive,
    });
  }

  // Verify parking exists and check vehicle type before taking a spot
  const parkingCheck = await ParkingLocation.findById(parkingId);
  if (!parkingCheck || parkingCheck.verificationStatus !== 'approved') {
    return res.status(404).json({
      success: false,
      message: 'Approved parking location not found.',
    });
  }
  if (parkingCheck.status !== 'active') {
    return res.status(409).json({
      success: false,
      message: 'This parking location is temporarily unavailable.',
    });
  }
  if (!parkingCheck.allowedVehicleTypes.includes(vehicleType)) {
    return res.status(400).json({
      success: false,
      message: `This location only permits: ${parkingCheck.allowedVehicleTypes.join(', ')}.`,
    });
  }

  // ATOMIC update prevents two drivers from occupying the same final available space
  const updatedParking = await ParkingLocation.findOneAndUpdate(
    {
      _id: parkingId,
      verificationStatus: 'approved',
      status: 'active',
      availableSpaces: { $gt: 0 },
    },
    {
      $inc: { occupiedSpaces: 1, availableSpaces: -1 },
      $set: { lastUpdated: new Date(), availabilityKnown: true },
    },
    { new: true }
  ).populate('partnerId', 'name email phone');

  if (!updatedParking) {
    return res.status(409).json({
      success: false,
      message: 'No spaces are currently available at this parking location.',
    });
  }

  let session;
  const entryTime = new Date();
  const expectedEndTime = parsedDuration
    ? new Date(entryTime.getTime() + parsedDuration * 60 * 1000)
    : null;
  try {
    session = await ParkingSession.create({
      userId: req.user ? req.user._id : null,
      guestToken: req.user ? null : ownerFilter.guestToken,
      parkingId: updatedParking._id,
      vehicleType,
      vehicleNumber: (vehicleNumber || '').trim().toUpperCase(),
      checkInMethod: checkInMethod === 'qr' ? 'qr' : 'manual',
      entryTime,
      plannedDurationMinutes: parsedDuration,
      expectedEndTime,
      status: 'active',
    });
  } catch (err) {
    // Roll back the spot if session creation fails
    await ParkingLocation.findByIdAndUpdate(updatedParking._id, {
      $inc: { occupiedSpaces: -1, availableSpaces: 1 },
      $set: { lastUpdated: new Date() },
    });
    throw err;
  }

  const populatedSession = await ParkingSession.findById(session._id).populate(
    'parkingId',
    'name address area latitude longitude entranceLatitude entranceLongitude availableSpaces totalCapacity parkingCharges qrToken'
  );

  const serializedParking = serializeParking(updatedParking);
  emitEvent('parking:updated', serializedParking);
  emitEvent('session:updated', { parkingId: updatedParking._id, action: 'start' });

  res.status(201).json({
    success: true,
    message: 'Parking session started. Space reserved in availability count.',
    session: populatedSession,
    parking: serializedParking,
  });
});

const endSession = asyncHandler(async (req, res) => {
  const sessionId = req.params.id;
  const ownerFilter = getSessionOwnerFilter(req);
  const isAdmin = req.user && req.user.role === 'admin';

  const session = await ParkingSession.findById(sessionId);
  if (!session) {
    return res.status(404).json({ success: false, message: 'Parking session not found.' });
  }

  const matchesUser = req.user && session.userId && String(session.userId) === String(req.user._id);
  const matchesGuest = ownerFilter?.guestToken && session.guestToken && session.guestToken === ownerFilter.guestToken;

  if (!matchesUser && !matchesGuest && !isAdmin) {
    return res.status(403).json({
      success: false,
      message: 'You are not authorized to end this parking session.',
    });
  }

  // Atomic guard so double-click cannot restore two spaces
  const closedSession = await ParkingSession.findOneAndUpdate(
    { _id: session._id, status: 'active' },
    { $set: { status: 'completed', exitTime: new Date() } },
    { new: true }
  ).populate('parkingId', 'name address area latitude longitude totalCapacity availableSpaces occupiedSpaces');

  if (!closedSession) {
    return res.status(409).json({
      success: false,
      message: 'This parking session has already ended.',
    });
  }

  const updatedParking = await ParkingLocation.findOneAndUpdate(
    { _id: closedSession.parkingId._id, occupiedSpaces: { $gt: 0 } },
    {
      $inc: { occupiedSpaces: -1, availableSpaces: 1 },
      $set: { lastUpdated: new Date() },
    },
    { new: true }
  ).populate('partnerId', 'name email phone');

  if (updatedParking) {
    const serializedParking = serializeParking(updatedParking);
    emitEvent('parking:updated', serializedParking);
    emitEvent('session:updated', { parkingId: updatedParking._id, action: 'end' });
  }

  res.json({
    success: true,
    message: 'Parking session ended. One space has been restored.',
    session: closedSession,
    parking: updatedParking ? serializeParking(updatedParking) : null,
  });
});

const getMySessions = asyncHandler(async (req, res) => {
  const ownerFilter = getSessionOwnerFilter(req);
  if (!ownerFilter) {
    return res.json({
      success: true,
      activeSession: null,
      history: [],
    });
  }

  const sessions = await ParkingSession.find(ownerFilter)
    .populate(
      'parkingId',
      'name address area latitude longitude entranceLatitude entranceLongitude parkingCharges availableSpaces totalCapacity qrToken'
    )
    .sort({ entryTime: -1 })
    .limit(50);

  const activeSession = sessions.find((s) => s.status === 'active') || null;
  const history = sessions.filter((s) => s.status === 'completed');

  res.json({
    success: true,
    activeSession,
    history,
  });
});

const extendSession = asyncHandler(async (req, res) => {
  const sessionId = req.params.id;
  const addMinutes = Number(req.body?.addMinutes);

  if (!Number.isFinite(addMinutes) || addMinutes < 1 || addMinutes > 240) {
    return res.status(400).json({
      success: false,
      message: 'Extension time must be between 1 and 240 minutes.',
    });
  }

  const ownerFilter = getSessionOwnerFilter(req);
  const isAdmin = req.user && req.user.role === 'admin';

  const session = await ParkingSession.findById(sessionId);
  if (!session) {
    return res.status(404).json({ success: false, message: 'Parking session not found.' });
  }
  if (session.status !== 'active') {
    return res.status(409).json({ success: false, message: 'Cannot extend a completed parking session.' });
  }

  const matchesUser = req.user && session.userId && String(session.userId) === String(req.user._id);
  const matchesGuest = ownerFilter?.guestToken && session.guestToken && session.guestToken === ownerFilter.guestToken;

  if (!matchesUser && !matchesGuest && !isAdmin) {
    return res.status(403).json({
      success: false,
      message: 'You are not authorized to extend this parking session.',
    });
  }

  const roundedAdd = Math.round(addMinutes);
  const baseMs = Math.max(
    session.expectedEndTime ? new Date(session.expectedEndTime).getTime() : 0,
    Date.now()
  );
  const newExpectedEndTime = new Date(baseMs + roundedAdd * 60 * 1000);
  const newPlannedMinutes = Math.min(
    1440,
    Math.round((newExpectedEndTime.getTime() - new Date(session.entryTime).getTime()) / 60000)
  );

  const updatedSession = await ParkingSession.findOneAndUpdate(
    { _id: session._id, status: 'active' },
    {
      $set: {
        expectedEndTime: newExpectedEndTime,
        plannedDurationMinutes: newPlannedMinutes,
      },
    },
    { new: true }
  ).populate(
    'parkingId',
    'name address area latitude longitude entranceLatitude entranceLongitude parkingCharges availableSpaces totalCapacity qrToken'
  );

  emitEvent('session:updated', { parkingId: updatedSession.parkingId?._id, action: 'extend' });

  res.json({
    success: true,
    message: `Parking time extended by ${roundedAdd} min.`,
    session: updatedSession,
  });
});

module.exports = { startSession, endSession, extendSession, getMySessions };
