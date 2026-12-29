const express = require('express');
const mongoose = require('mongoose');
const ClassSubject = require('../models/ClassSubject');
const SchoolClass = require('../models/Class');
const Subject = require('../models/Subject');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function validId(id) {
  return /^[a-f\d]{24}$/i.test(id) && mongoose.Types.ObjectId.isValid(id);
}

function validateObjectBody(body, res) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ success: false, message: 'Request body must be a JSON object.' });
    return false;
  }
  return true;
}

function rejectUnknownFields(body, allowedFields, res) {
  for (const field of Object.keys(body)) {
    if (!allowedFields.includes(field)) {
      res.status(400).json({ success: false, message: `Unknown field: ${field}` });
      return true;
    }
  }
  return false;
}

function duplicateMessage(assignment) {
  return assignment.status === 'inactive'
    ? 'This class-subject assignment is inactive; reactivate it instead.'
    : 'This class and subject are already assigned.';
}

async function duplicateResponse(error, res, classId, subjectId) {
  if (error.code !== 11000) return false;

  const assignment = await ClassSubject.findOne({ class: classId, subject: subjectId });
  res.status(409).json({
    success: false,
    message: assignment
      ? duplicateMessage(assignment)
      : 'This class and subject are already assigned.'
  });
  return true;
}

function sortByNames(assignments) {
  return assignments.sort((first, second) => {
    const classOrder = first.class.name.localeCompare(second.class.name, undefined, { sensitivity: 'base' });
    if (classOrder !== 0) return classOrder;
    return first.subject.name.localeCompare(second.subject.name, undefined, { sensitivity: 'base' });
  });
}

router.use(authenticate, requireRole('admin'));

router.get('/', asyncRoute(async (req, res) => {
  const filter = {};
  if (req.query.classId !== undefined) {
    if (!validId(req.query.classId)) {
      return res.status(400).json({ success: false, message: 'Class ID is invalid.' });
    }
    filter.class = req.query.classId;
  }
  if (req.query.subjectId !== undefined) {
    if (!validId(req.query.subjectId)) {
      return res.status(400).json({ success: false, message: 'Subject ID is invalid.' });
    }
    filter.subject = req.query.subjectId;
  }
  if (req.query.status !== undefined) {
    if (!['active', 'inactive'].includes(req.query.status)) {
      return res.status(400).json({ success: false, message: 'status must be active or inactive.' });
    }
    filter.status = req.query.status;
  }

  const assignments = await ClassSubject.find(filter)
    .populate('class', 'name')
    .populate('subject', 'name');
  return res.json({ success: true, data: { assignments: sortByNames(assignments) } });
}));

router.post('/', asyncRoute(async (req, res) => {
  if (!validateObjectBody(req.body, res)) return;
  if (!Object.prototype.hasOwnProperty.call(req.body, 'classId')) {
    return res.status(400).json({ success: false, message: 'classId is required.' });
  }
  if (!Object.prototype.hasOwnProperty.call(req.body, 'subjectId')) {
    return res.status(400).json({ success: false, message: 'subjectId is required.' });
  }
  if (!validId(req.body.classId)) {
    return res.status(400).json({ success: false, message: 'Class ID is invalid.' });
  }
  if (!validId(req.body.subjectId)) {
    return res.status(400).json({ success: false, message: 'Subject ID is invalid.' });
  }

  const schoolClass = await SchoolClass.findById(req.body.classId);
  if (!schoolClass) {
    return res.status(404).json({ success: false, message: 'Class not found.' });
  }
  if (schoolClass.status !== 'active') {
    return res.status(400).json({ success: false, message: 'Class is inactive.' });
  }

  const subject = await Subject.findById(req.body.subjectId);
  if (!subject) {
    return res.status(404).json({ success: false, message: 'Subject not found.' });
  }
  if (subject.status !== 'active') {
    return res.status(400).json({ success: false, message: 'Subject is inactive.' });
  }

  const existing = await ClassSubject.findOne({
    class: req.body.classId,
    subject: req.body.subjectId
  });
  if (existing) {
    return res.status(409).json({ success: false, message: duplicateMessage(existing) });
  }

  try {
    const assignment = await ClassSubject.create({
      class: req.body.classId,
      subject: req.body.subjectId
    });
    await assignment.populate([
      { path: 'class', select: 'name' },
      { path: 'subject', select: 'name' }
    ]);
    return res.status(201).json({ success: true, data: { assignment } });
  } catch (error) {
    if (await duplicateResponse(error, res, req.body.classId, req.body.subjectId)) return;
    throw error;
  }
}));

router.get('/:id', asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Class-subject assignment ID is invalid.' });
  }
  const assignment = await ClassSubject.findById(req.params.id)
    .populate('class', 'name')
    .populate('subject', 'name');
  if (!assignment) {
    return res.status(404).json({ success: false, message: 'Class-subject assignment not found.' });
  }
  return res.json({ success: true, data: { assignment } });
}));

router.patch('/:id/status', asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Class-subject assignment ID is invalid.' });
  }
  if (!validateObjectBody(req.body, res)) return;
  if (rejectUnknownFields(req.body, ['status'], res)) return;
  if (!['active', 'inactive'].includes(req.body.status)) {
    return res.status(400).json({ success: false, message: 'status must be active or inactive.' });
  }

  const assignment = await ClassSubject.findById(req.params.id);
  if (!assignment) {
    return res.status(404).json({ success: false, message: 'Class-subject assignment not found.' });
  }
  assignment.status = req.body.status;
  await assignment.save();
  await assignment.populate([
    { path: 'class', select: 'name' },
    { path: 'subject', select: 'name' }
  ]);
  return res.json({ success: true, data: { assignment } });
}));

module.exports = router;
