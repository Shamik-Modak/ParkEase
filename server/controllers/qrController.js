const QRCode = require('qrcode');
const ParkingLocation = require('../models/ParkingLocation');
const ParkingSession = require('../models/ParkingSession');
const { serializeParking, buildQrPayloadUrl, asyncHandler } = require('../utils/helpers');
const { startSession, endSession } = require('./sessionController');

const extractQrCode = (raw) => {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();

  // If scanned content is a URL with ?code=...
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const url = new URL(trimmed);
      const code = url.searchParams.get('code');
      if (code) return code.trim().toUpperCase();
    }
  } catch {
    // Ignore URL parse error
  }

  // If scanned content is JSON
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed.code) return String(parsed.code).trim().toUpperCase();
    } catch {
      // Ignore JSON parse error
    }
  }

  return trimmed.toUpperCase();
};

const generateParkingQr = asyncHandler(async (req, res) => {
  const location = await ParkingLocation.findById(req.params.parkingId);
  if (!location) {
    return res.status(404).json({ success: false, message: 'Parking location not found.' });
  }

  const isAdmin = req.user.role === 'admin';
  const isOwner = req.user.role === 'partner' && location.partnerId && String(location.partnerId) === String(req.user._id);
  if (!isAdmin && !isOwner) {
    return res.status(403).json({
      success: false,
      message: 'You are not authorized to generate QR codes for this location.',
    });
  }

  // Ensure location has a secure opaque token (never exposes DB _id or secrets)
  if (!location.qrToken) {
    location.qrToken = ParkingLocation.generateQrToken();
    await location.save();
  }

  const qrUrl = buildQrPayloadUrl(location.qrToken);
  const qrDataUrl = await QRCode.toDataURL(qrUrl, {
    width: 360,
    margin: 2,
    color: {
      dark: '#0F2942',
      light: '#FFFFFF',
    },
  });

  res.json({
    success: true,
    data: {
      parkingId: location._id,
      name: location.name,
      area: location.area,
      address: location.address,
      qrToken: location.qrToken,
      qrUrl,
      qrDataUrl,
    },
  });
});

const verifyQrCode = asyncHandler(async (req, res) => {
  const rawCode = req.params.code || req.body?.code || req.query?.code;
  const code = extractQrCode(rawCode);

  if (!code) {
    return res.status(400).json({ success: false, message: 'QR code is required.' });
  }

  const location = await ParkingLocation.findOne({ qrToken: code }).populate('partnerId', 'name phone');
  if (!location || location.verificationStatus !== 'approved') {
    return res.status(404).json({
      success: false,
      message: 'No approved ParkEase location matches this QR code.',
    });
  }

  // Check if current driver/guest has an active session at this location
  let activeSessionAtLocation = null;
  const guestToken = req.headers['x-guest-token'] || req.query?.guestToken;
  const ownerFilter = req.user
    ? { userId: req.user._id }
    : guestToken && typeof guestToken === 'string' && guestToken.length >= 8
    ? { guestToken }
    : null;

  if (ownerFilter) {
    activeSessionAtLocation = await ParkingSession.findOne({
      ...ownerFilter,
      parkingId: location._id,
      status: 'active',
    }).populate('parkingId', 'name area address');
  }

  res.json({
    success: true,
    data: {
      parking: serializeParking(location),
      activeSessionAtLocation,
    },
  });
});

const processQrAction = asyncHandler(async (req, res, next) => {
  const { code, action = 'check-in', vehicleType, vehicleNumber, guestToken } = req.body;
  const cleanCode = extractQrCode(code);

  const location = await ParkingLocation.findOne({ qrToken: cleanCode });
  if (!location || location.verificationStatus !== 'approved') {
    return res.status(404).json({
      success: false,
      message: 'Invalid QR code or unapproved parking location.',
    });
  }

  if (action === 'check-out') {
    const ownerFilter = req.user
      ? { userId: req.user._id }
      : guestToken && typeof guestToken === 'string' && guestToken.length >= 8
      ? { guestToken }
      : null;

    if (!ownerFilter) {
      return res.status(400).json({ success: false, message: 'No active session identifier found.' });
    }

    const activeSession = await ParkingSession.findOne({
      ...ownerFilter,
      parkingId: location._id,
      status: 'active',
    });

    if (!activeSession) {
      return res.status(404).json({
        success: false,
        message: 'No active parking session found for you at this location.',
      });
    }

    req.params.id = String(activeSession._id);
    return endSession(req, res, next);
  }

  req.body.parkingId = String(location._id);
  req.body.checkInMethod = 'qr';
  req.body.vehicleType = vehicleType || location.allowedVehicleTypes[0] || 'car';
  req.body.vehicleNumber = vehicleNumber || '';
  return startSession(req, res, next);
});

module.exports = { generateParkingQr, verifyQrCode, processQrAction };
