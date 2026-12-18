const Report = require('../models/Report');
const ParkingLocation = require('../models/ParkingLocation');
const { asyncHandler } = require('../utils/helpers');
const { emitEvent } = require('../services/socketService');

const createReport = asyncHandler(async (req, res) => {
  const { parkingId, reportType, description, reporterName } = req.body;

  if (!parkingId || !reportType || !description) {
    return res.status(400).json({
      success: false,
      message: 'Parking location, issue type, and description are required.',
    });
  }

  const validTypes = [
    'incorrect-availability',
    'blocked-entrance',
    'illegal-parking',
    'incorrect-location',
  ];
  if (!validTypes.includes(reportType)) {
    return res.status(400).json({ success: false, message: 'Invalid report type selected.' });
  }

  const parking = await ParkingLocation.findById(parkingId);
  if (!parking) {
    return res.status(404).json({ success: false, message: 'Selected parking location not found.' });
  }

  const report = await Report.create({
    userId: req.user ? req.user._id : null,
    reporterName: req.user ? req.user.name : (reporterName || 'Anonymous Driver').trim(),
    parkingId: parking._id,
    reportType,
    description: description.trim(),
    status: 'pending',
  });

  const populated = await Report.findById(report._id)
    .populate('parkingId', 'name area address')
    .populate('userId', 'name email');

  emitEvent('report:created', populated);

  res.status(201).json({
    success: true,
    message: 'Thank you! Your report has been submitted for municipal review.',
    data: populated,
  });
});

const getReports = asyncHandler(async (req, res) => {
  const { status, reportType } = req.query;
  const query = {};
  if (status && status !== 'all') query.status = status;
  if (reportType && reportType !== 'all') query.reportType = reportType;

  // Partners can view reports only for their own locations
  if (req.user.role === 'partner') {
    const partnerLocations = await ParkingLocation.find({ partnerId: req.user._id }).select('_id');
    query.parkingId = { $in: partnerLocations.map((l) => l._id) };
  }

  const reports = await Report.find(query)
    .populate('parkingId', 'name area address')
    .populate('userId', 'name email')
    .sort({ createdAt: -1 });

  res.json({
    success: true,
    count: reports.length,
    data: reports,
  });
});

const updateReportStatus = asyncHandler(async (req, res) => {
  const { status, adminNote } = req.body;
  const validStatuses = ['pending', 'reviewed', 'resolved', 'rejected'];
  if (!status || !validStatuses.includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid status value.' });
  }

  const updates = { status };
  if (adminNote !== undefined) updates.adminNote = adminNote.trim();

  const report = await Report.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true })
    .populate('parkingId', 'name area address')
    .populate('userId', 'name email');

  if (!report) {
    return res.status(404).json({ success: false, message: 'Report not found.' });
  }

  emitEvent('report:updated', report);

  res.json({
    success: true,
    message: `Report marked as ${status}.`,
    data: report,
  });
});

module.exports = { createReport, getReports, updateReportStatus };
