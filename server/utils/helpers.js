/**
 * Calculates straight-line distance in kilometers between two coordinates using Haversine formula.
 */
const haversineDistanceKm = (lat1, lon1, lat2, lon2) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
};

/**
 * Estimate walking distance (slightly longer than straight-line for city lanes) and minutes.
 */
const estimateWalking = (distanceKm) => {
  const walkingKm = Number((distanceKm * 1.25).toFixed(2));
  const walkingMeters = Math.round(walkingKm * 1000);
  const walkingMinutes = Math.max(1, Math.round((walkingKm / 4.5) * 60));
  return { walkingKm, walkingMeters, walkingMinutes };
};

const serializeParking = (doc, refLat = null, refLng = null) => {
  const obj = typeof doc.toObject === 'function' ? doc.toObject({ virtuals: true }) : { ...doc };
  let availabilityStatus = obj.availabilityStatus;
  if (!availabilityStatus) {
    if (obj.status === 'temporarily-unavailable' || obj.status === 'inactive' || obj.availabilityKnown === false) {
      availabilityStatus = 'unknown';
    } else if (obj.availableSpaces <= 0) {
      availabilityStatus = 'full';
    } else if (obj.availableSpaces / Math.max(obj.totalCapacity, 1) <= 0.25 || obj.availableSpaces <= 3) {
      availabilityStatus = 'limited';
    } else {
      availabilityStatus = 'available';
    }
  }

  const result = {
    ...obj,
    availabilityStatus,
    utilizationPercent: obj.totalCapacity > 0
      ? Math.round((obj.occupiedSpaces / obj.totalCapacity) * 100)
      : 0,
  };

  if (refLat !== null && refLng !== null && !Number.isNaN(refLat) && !Number.isNaN(refLng)) {
    const distanceKm = haversineDistanceKm(refLat, refLng, obj.latitude, obj.longitude);
    const { walkingKm, walkingMeters, walkingMinutes } = estimateWalking(distanceKm);
    result.distanceKm = distanceKm;
    result.walkingKm = walkingKm;
    result.walkingMeters = walkingMeters;
    result.walkingMinutes = walkingMinutes;
  }

  return result;
};

const buildQrPayloadUrl = (qrToken) => {
  const baseUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
  return `${baseUrl}/scan?code=${encodeURIComponent(qrToken)}`;
};

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = {
  haversineDistanceKm,
  estimateWalking,
  serializeParking,
  buildQrPayloadUrl,
  asyncHandler,
};
