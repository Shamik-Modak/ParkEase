const ParkingLocation = require('../models/ParkingLocation');
const ParkingSession = require('../models/ParkingSession');
const Report = require('../models/Report');
const User = require('../models/User');
const { serializeParking, asyncHandler } = require('../utils/helpers');

const getAdminOverview = asyncHandler(async (req, res) => {
  const [locations, partnersCount, pendingReports, totalReports, activeSessionsCount] = await Promise.all([
    ParkingLocation.find().populate('partnerId', 'name email phone'),
    User.countDocuments({ role: 'partner' }),
    Report.countDocuments({ status: 'pending' }),
    Report.countDocuments(),
    ParkingSession.countDocuments({ status: 'active' }),
  ]);

  const approved = locations.filter((l) => l.verificationStatus === 'approved');
  const totalCapacity = approved.reduce((sum, l) => sum + l.totalCapacity, 0);
  const occupiedSpaces = approved.reduce((sum, l) => sum + l.occupiedSpaces, 0);
  const availableSpaces = approved.reduce((sum, l) => sum + l.availableSpaces, 0);

  res.json({
    success: true,
    data: {
      totalLocations: locations.length,
      approvedLocations: approved.length,
      pendingLocations: locations.filter((l) => l.verificationStatus === 'pending').length,
      totalCapacity,
      occupiedSpaces,
      availableSpaces,
      utilizationPercent: totalCapacity > 0 ? Math.round((occupiedSpaces / totalCapacity) * 100) : 0,
      registeredPartners: partnersCount,
      pendingReports,
      totalReports,
      activeSessions: activeSessionsCount,
      isDemoDataIncluded: locations.some((l) => l.isDemoData),
    },
  });
});

const getAllLocationsAdmin = asyncHandler(async (req, res) => {
  const locations = await ParkingLocation.find()
    .populate('partnerId', 'name email phone')
    .sort({ createdAt: -1 });

  res.json({
    success: true,
    count: locations.length,
    data: locations.map((l) => serializeParking(l)),
  });
});

const getPartners = asyncHandler(async (req, res) => {
  const partners = await User.find({ role: 'partner' }).sort({ createdAt: -1 });
  const locations = await ParkingLocation.find({ partnerId: { $ne: null } }).select('name area partnerId totalCapacity occupiedSpaces');

  const data = partners.map((p) => {
    const assigned = locations.filter((l) => String(l.partnerId) === String(p._id));
    return {
      ...p.toSafeObject(),
      assignedLocationsCount: assigned.length,
      assignedLocations: assigned.map((l) => ({ _id: l._id, name: l.name, area: l.area })),
    };
  });

  res.json({
    success: true,
    count: data.length,
    data,
  });
});

const getAnalytics = asyncHandler(async (req, res) => {
  const locations = await ParkingLocation.find({ verificationStatus: 'approved' });
  const serialized = locations.map((l) => serializeParking(l));

  // Utilization by area
  const areaMap = {};
  serialized.forEach((loc) => {
    if (!areaMap[loc.area]) {
      areaMap[loc.area] = { area: loc.area, capacity: 0, occupied: 0, available: 0, locations: 0 };
    }
    areaMap[loc.area].capacity += loc.totalCapacity;
    areaMap[loc.area].occupied += loc.occupiedSpaces;
    areaMap[loc.area].available += loc.availableSpaces;
    areaMap[loc.area].locations += 1;
  });
  const utilizationByArea = Object.values(areaMap).map((item) => ({
    ...item,
    utilization: item.capacity > 0 ? Math.round((item.occupied / item.capacity) * 100) : 0,
  }));

  // Main-road vs side-lane comparison
  const zoneComparison = ['side-lane', 'main-road'].map((type) => {
    const matching = serialized.filter((l) => l.zoneType === type);
    const capacity = matching.reduce((s, l) => s + l.totalCapacity, 0);
    const occupied = matching.reduce((s, l) => s + l.occupiedSpaces, 0);
    const available = matching.reduce((s, l) => s + l.availableSpaces, 0);
    return {
      type: type === 'side-lane' ? 'Side Lanes' : 'Main Road Kerbs',
      locations: matching.length,
      capacity,
      occupied,
      available,
      utilization: capacity > 0 ? Math.round((occupied / capacity) * 100) : 0,
    };
  });

  // Most used and underutilized locations
  const sortedByUtil = [...serialized].sort((a, b) => b.utilizationPercent - a.utilizationPercent);
  const mostUsed = sortedByUtil.slice(0, 5).map((l) => ({
    name: l.name.length > 24 ? `${l.name.slice(0, 22)}…` : l.name,
    fullName: l.name,
    area: l.area,
    utilization: l.utilizationPercent,
    occupied: l.occupiedSpaces,
    capacity: l.totalCapacity,
  }));

  const underutilized = [...serialized]
    .sort((a, b) => a.utilizationPercent - b.utilizationPercent)
    .slice(0, 5)
    .map((l) => ({
      name: l.name.length > 24 ? `${l.name.slice(0, 22)}…` : l.name,
      fullName: l.name,
      area: l.area,
      utilization: l.utilizationPercent,
      available: l.availableSpaces,
      capacity: l.totalCapacity,
    }));

  // Daily activity from actual ParkingSession records over last 7 days
  const days = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    days.push(d);
  }

  const weekStart = days[0];
  const recentSessions = await ParkingSession.find({
    entryTime: { $gte: weekStart },
  }).populate('parkingId', 'zoneType');

  const dailyActivity = days.map((dayDate) => {
    const nextDay = new Date(dayDate);
    nextDay.setDate(nextDay.getDate() + 1);
    const daySessions = recentSessions.filter((s) => s.entryTime >= dayDate && s.entryTime < nextDay);
    const sideLane = daySessions.filter((s) => s.parkingId?.zoneType === 'side-lane').length;
    const mainRoad = daySessions.filter((s) => s.parkingId?.zoneType === 'main-road').length;
    return {
      day: dayDate.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }),
      sessions: daySessions.length,
      sideLane,
      mainRoad,
    };
  });

  res.json({
    success: true,
    note: 'Includes clearly labelled demonstration data seeded for Nagpur prototype analytics.',
    data: {
      utilizationByArea,
      zoneComparison,
      mostUsed,
      underutilized,
      dailyActivity,
      hasRealSessions: recentSessions.length > 0,
    },
  });
});

module.exports = {
  getAdminOverview,
  getAllLocationsAdmin,
  getPartners,
  getAnalytics,
};
