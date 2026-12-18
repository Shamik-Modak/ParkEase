require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const ParkingLocation = require('../models/ParkingLocation');
const ParkingSession = require('../models/ParkingSession');
const Report = require('../models/Report');

const seed = async () => {
  await connectDB();

  console.log('Clearing existing ParkEase demonstration records...');
  await Promise.all([
    User.deleteMany({}),
    ParkingLocation.deleteMany({}),
    ParkingSession.deleteMany({}),
    Report.deleteMany({}),
  ]);

  console.log('Creating demonstration user accounts...');
  const [admin, partner1, partner2, driver] = await User.create([
    {
      name: 'NMC Demo Authority',
      email: 'admin@parkease.demo',
      password: 'Password@123',
      phone: '9822000001',
      role: 'admin',
      preferredLanguage: 'en',
    },
    {
      name: 'Rajesh Kulkarni (Demo Partner)',
      email: 'partner1@parkease.demo',
      password: 'Password@123',
      phone: '9822000002',
      role: 'partner',
      preferredLanguage: 'mr',
    },
    {
      name: 'Priya Deshmukh (Demo Partner)',
      email: 'partner2@parkease.demo',
      password: 'Password@123',
      phone: '9822000003',
      role: 'partner',
      preferredLanguage: 'hi',
    },
    {
      name: 'Amit Joshi (Demo Driver)',
      email: 'driver@parkease.demo',
      password: 'Password@123',
      phone: '9822000004',
      role: 'driver',
      preferredLanguage: 'en',
    },
  ]);

  console.log('Creating fictional Nagpur demonstration parking locations...');
  const now = new Date();
  const minsAgo = (m) => new Date(now.getTime() - m * 60 * 1000);

  const parkingSeeds = [
    // SITABULDI (near 21.1430, 79.0825)
    {
      name: 'Demo Side-Lane A – Sitabuldi West Pocket',
      address: 'Sample Inner Lane 3, near Sitabuldi Market (Demo Only)',
      area: 'Sitabuldi',
      zoneType: 'side-lane',
      description: 'Fictional prototype side-lane pocket designed to demonstrate shifting kerb traffic off the main market road.',
      latitude: 21.1438,
      longitude: 79.0806,
      entranceLatitude: 21.1435,
      entranceLongitude: 79.0811,
      totalCapacity: 30,
      occupiedSpaces: 12,
      allowedVehicleTypes: ['two-wheeler', 'car'],
      parkingCharges: { isFree: true, hourlyRate: 0, note: 'Free municipal demo zone' },
      status: 'active',
      verificationStatus: 'approved',
      availabilityKnown: true,
      isDemoData: true,
      partnerId: partner1._id,
      qrToken: 'PK-SIT-SIDE-01',
      lastUpdated: minsAgo(4),
    },
    {
      name: 'Demo Side-Lane B – Central Avenue Rear Bay',
      address: 'Sample Rear Access Lane, Sitabuldi East (Demo Only)',
      area: 'Sitabuldi',
      zoneType: 'side-lane',
      description: 'Demonstrates a limited-availability bay just 2 minutes walk from the main shopping stretch.',
      latitude: 21.1449,
      longitude: 79.0848,
      entranceLatitude: 21.1446,
      entranceLongitude: 79.0845,
      totalCapacity: 20,
      occupiedSpaces: 17,
      allowedVehicleTypes: ['two-wheeler', 'car', 'auto'],
      parkingCharges: { isFree: false, hourlyRate: 20, note: '₹20/hr (Cars) • ₹10/hr (Two-wheelers) — Demo rate' },
      status: 'active',
      verificationStatus: 'approved',
      availabilityKnown: true,
      isDemoData: true,
      partnerId: partner1._id,
      qrToken: 'PK-SIT-SIDE-02',
      lastUpdated: minsAgo(9),
    },
    {
      name: 'Demo Main-Road Kerb – Sitabuldi Interchange',
      address: 'Main Road Sample Kerb Bay, Sitabuldi (Demo Only)',
      area: 'Sitabuldi',
      zoneType: 'main-road',
      description: 'Fictional main-road kerb sample used for municipal congestion comparison against side lanes.',
      latitude: 21.1419,
      longitude: 79.0832,
      entranceLatitude: 21.1419,
      entranceLongitude: 79.0832,
      totalCapacity: 15,
      occupiedSpaces: 15,
      allowedVehicleTypes: ['two-wheeler', 'car'],
      parkingCharges: { isFree: false, hourlyRate: 30, note: '₹30/hr peak kerb demo rate' },
      status: 'active',
      verificationStatus: 'approved',
      availabilityKnown: true,
      isDemoData: true,
      partnerId: partner1._id,
      qrToken: 'PK-SIT-MAIN-03',
      lastUpdated: minsAgo(2),
    },
    {
      name: 'Demo Two-Wheeler Lane – Modi No. 3 Side Pocket',
      address: 'Sample Quiet Lane, Sitabuldi South (Demo Only)',
      area: 'Sitabuldi',
      zoneType: 'side-lane',
      description: 'Dedicated two-wheeler demonstration bay to reduce footway crowding near metro approach.',
      latitude: 21.1408,
      longitude: 79.0809,
      entranceLatitude: 21.1411,
      entranceLongitude: 79.0812,
      totalCapacity: 40,
      occupiedSpaces: 14,
      allowedVehicleTypes: ['two-wheeler'],
      parkingCharges: { isFree: true, hourlyRate: 0, note: 'Free for two-wheelers (Demo)' },
      status: 'active',
      verificationStatus: 'approved',
      availabilityKnown: true,
      isDemoData: true,
      partnerId: partner1._id,
      qrToken: 'PK-SIT-SIDE-04',
      lastUpdated: minsAgo(15),
    },

    // DHARAMPETH (near 21.1436, 79.0600)
    {
      name: 'Demo Side-Lane A – Dharampeth Garden Lane',
      address: 'Sample Inner Cross Lane 2, Dharampeth (Demo Only)',
      area: 'Dharampeth',
      zoneType: 'side-lane',
      description: 'Spacious fictional off-road parking bay for café and clinic visitors.',
      latitude: 21.1445,
      longitude: 79.0598,
      entranceLatitude: 21.1442,
      entranceLongitude: 79.0603,
      totalCapacity: 28,
      occupiedSpaces: 8,
      allowedVehicleTypes: ['two-wheeler', 'car'],
      parkingCharges: { isFree: true, hourlyRate: 0, note: 'Free demo community lane' },
      status: 'active',
      verificationStatus: 'approved',
      availabilityKnown: true,
      isDemoData: true,
      partnerId: partner2._id,
      qrToken: 'PK-DHA-SIDE-01',
      lastUpdated: minsAgo(6),
    },
    {
      name: 'Demo Side-Lane B – West High Court Rear Pocket',
      address: 'Sample Service Lane, Dharampeth (Demo Only)',
      area: 'Dharampeth',
      zoneType: 'side-lane',
      description: 'Demonstrates a yellow limited-availability warning close to shopping clinics.',
      latitude: 21.1422,
      longitude: 79.0621,
      entranceLatitude: 21.1426,
      entranceLongitude: 79.0619,
      totalCapacity: 16,
      occupiedSpaces: 13,
      allowedVehicleTypes: ['two-wheeler', 'car'],
      parkingCharges: { isFree: false, hourlyRate: 15, note: '₹15/hr demo rate' },
      status: 'active',
      verificationStatus: 'approved',
      availabilityKnown: true,
      isDemoData: true,
      partnerId: partner2._id,
      qrToken: 'PK-DHA-SIDE-02',
      lastUpdated: minsAgo(11),
    },
    {
      name: 'Demo Main-Road Kerb – Dharampeth Market Strip',
      address: 'Sample Main Road Strip, Dharampeth (Demo Only)',
      area: 'Dharampeth',
      zoneType: 'main-road',
      description: 'High-occupancy main-road strip for side-lane comparison charts.',
      latitude: 21.1432,
      longitude: 79.0575,
      entranceLatitude: 21.1432,
      entranceLongitude: 79.0575,
      totalCapacity: 14,
      occupiedSpaces: 14,
      allowedVehicleTypes: ['car', 'two-wheeler'],
      parkingCharges: { isFree: false, hourlyRate: 25, note: '₹25/hr main kerb demo rate' },
      status: 'active',
      verificationStatus: 'approved',
      availabilityKnown: true,
      isDemoData: true,
      partnerId: partner2._id,
      qrToken: 'PK-DHA-MAIN-03',
      lastUpdated: minsAgo(3),
    },

    // SADAR (near 21.1610, 79.0785)
    {
      name: 'Demo Side-Lane A – Sadar Residency Lane',
      address: 'Sample Residency Bye-Lane, Sadar (Demo Only)',
      area: 'Sadar',
      zoneType: 'side-lane',
      description: 'Quiet fictional side-lane lot ideal for office commuters and visitors.',
      latitude: 21.1619,
      longitude: 79.0792,
      entranceLatitude: 21.1616,
      entranceLongitude: 79.0788,
      totalCapacity: 35,
      occupiedSpaces: 10,
      allowedVehicleTypes: ['two-wheeler', 'car', 'van'],
      parkingCharges: { isFree: true, hourlyRate: 0, note: 'Free prototype parking' },
      status: 'active',
      verificationStatus: 'approved',
      availabilityKnown: true,
      isDemoData: true,
      partnerId: partner2._id,
      qrToken: 'PK-SAD-SIDE-01',
      lastUpdated: minsAgo(7),
    },
    {
      name: 'Demo Side-Lane B – Sadar Bazaar Back Lane',
      address: 'Sample Back Lane 4, Sadar (Demo Only)',
      area: 'Sadar',
      zoneType: 'side-lane',
      description: 'Demonstrates unknown/temporarily unavailable grey marker status during maintenance.',
      latitude: 21.1597,
      longitude: 79.0764,
      entranceLatitude: 21.1599,
      entranceLongitude: 79.0769,
      totalCapacity: 18,
      occupiedSpaces: 0,
      allowedVehicleTypes: ['two-wheeler', 'car'],
      parkingCharges: { isFree: true, hourlyRate: 0, note: 'Temporarily closed for lane work (Demo)' },
      status: 'temporarily-unavailable',
      verificationStatus: 'approved',
      availabilityKnown: false,
      isDemoData: true,
      partnerId: partner2._id,
      qrToken: 'PK-SAD-SIDE-02',
      lastUpdated: minsAgo(45),
    },
    {
      name: 'Demo Main-Road Kerb – Mount Road Strip',
      address: 'Sample Mount Road Kerb, Sadar (Demo Only)',
      area: 'Sadar',
      zoneType: 'main-road',
      description: 'Fictional main-road bay near eateries showing peak congestion vs nearby side lane.',
      latitude: 21.1604,
      longitude: 79.0808,
      entranceLatitude: 21.1604,
      entranceLongitude: 79.0808,
      totalCapacity: 12,
      occupiedSpaces: 10,
      allowedVehicleTypes: ['two-wheeler', 'car'],
      parkingCharges: { isFree: false, hourlyRate: 20, note: '₹20/hr demo rate' },
      status: 'active',
      verificationStatus: 'approved',
      availabilityKnown: true,
      isDemoData: true,
      partnerId: partner1._id,
      qrToken: 'PK-SAD-MAIN-03',
      lastUpdated: minsAgo(18),
    },

    // Pending approval (only visible in Admin dashboard!)
    {
      name: 'Pending Proposal – Dharampeth North Inner Lane',
      address: 'Proposed Sample Pocket, Dharampeth North (Demo Pending)',
      area: 'Dharampeth',
      zoneType: 'side-lane',
      description: 'Submitted demo proposal awaiting municipal authority verification before appearing to drivers.',
      latitude: 21.1462,
      longitude: 79.0589,
      entranceLatitude: 21.1460,
      entranceLongitude: 79.0591,
      totalCapacity: 24,
      occupiedSpaces: 0,
      allowedVehicleTypes: ['two-wheeler', 'car'],
      parkingCharges: { isFree: true, hourlyRate: 0, note: 'Pending verification' },
      status: 'active',
      verificationStatus: 'pending',
      availabilityKnown: true,
      isDemoData: true,
      partnerId: partner2._id,
      qrToken: 'PK-DHA-PEND-01',
      lastUpdated: minsAgo(120),
    },
    {
      name: 'Pending Proposal – Sitabuldi Annex Side Bay',
      address: 'Proposed Sample Annex, Sitabuldi (Demo Pending)',
      area: 'Sitabuldi',
      zoneType: 'side-lane',
      description: 'Awaiting authority sign-off on signage and lane clearance.',
      latitude: 21.1456,
      longitude: 79.0819,
      entranceLatitude: 21.1454,
      entranceLongitude: 79.0821,
      totalCapacity: 15,
      occupiedSpaces: 0,
      allowedVehicleTypes: ['two-wheeler'],
      parkingCharges: { isFree: true, hourlyRate: 0, note: 'Pending verification' },
      status: 'active',
      verificationStatus: 'pending',
      availabilityKnown: true,
      isDemoData: true,
      partnerId: partner1._id,
      qrToken: 'PK-SIT-PEND-02',
      lastUpdated: minsAgo(180),
    },
  ];

  const createdParkings = await ParkingLocation.create(parkingSeeds);

  console.log('Creating demonstration parking sessions (last 7 days)...');
  const approvedParkings = createdParkings.filter((p) => p.verificationStatus === 'approved' && p.status === 'active');
  const sampleSessions = [];
  for (let daysBack = 6; daysBack >= 0; daysBack -= 1) {
    const countForDay = 4 + (daysBack % 5);
    for (let j = 0; j < countForDay; j += 1) {
      const target = approvedParkings[(daysBack * 3 + j) % approvedParkings.length];
      const entry = new Date();
      entry.setDate(entry.getDate() - daysBack);
      entry.setHours(9 + (j * 2) % 10, (j * 17) % 60, 0, 0);
      const exit = new Date(entry.getTime() + (45 + (j % 4) * 30) * 60 * 1000);
      sampleSessions.push({
        userId: driver._id,
        parkingId: target._id,
        vehicleType: target.allowedVehicleTypes.includes('car') && j % 2 === 0 ? 'car' : 'two-wheeler',
        vehicleNumber: `MH31DM${1000 + daysBack * 10 + j}`,
        checkInMethod: j % 2 === 0 ? 'qr' : 'manual',
        entryTime: entry,
        exitTime: exit,
        status: 'completed',
      });
    }
  }
  await ParkingSession.insertMany(sampleSessions);

  console.log('Creating demonstration community reports...');
  await Report.create([
    {
      userId: driver._id,
      reporterName: driver.name,
      parkingId: createdParkings[1]._id,
      reportType: 'incorrect-availability',
      description: 'Demo report: Board showed 5 free spots but only 3 spots appeared open near the rear entrance.',
      status: 'pending',
    },
    {
      userId: null,
      reporterName: 'Local Resident (Demo)',
      parkingId: createdParkings[2]._id,
      reportType: 'illegal-parking',
      description: 'Demo report: Delivery van parked across the marked kerb exit during evening rush hour.',
      status: 'pending',
    },
    {
      userId: driver._id,
      reporterName: driver.name,
      parkingId: createdParkings[4]._id,
      reportType: 'blocked-entrance',
      description: 'Demo report: Temporary barricade left partially open at side-lane turn.',
      status: 'reviewed',
      adminNote: 'Partner notified to verify entrance clearance.',
    },
    {
      userId: null,
      reporterName: 'Commuter (Demo)',
      parkingId: createdParkings[7]._id,
      reportType: 'incorrect-location',
      description: 'Demo report: Entrance pin sits slightly east of the actual lane opening.',
      status: 'resolved',
      adminNote: 'Entrance coordinates updated for clarity.',
    },
  ]);

  console.log('Seed completed successfully!');
  console.log('Demo Accounts (Password for all: Password@123):');
  console.log('  Admin:    admin@parkease.demo');
  console.log('  Partner1: partner1@parkease.demo');
  console.log('  Partner2: partner2@parkease.demo');
  console.log('  Driver:   driver@parkease.demo');

  await mongoose.disconnect();
};

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
