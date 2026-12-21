const express = require('express');
const mongoose = require('mongoose');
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

function normalizeName(name) {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function validateName(name, res) {
  if (typeof name !== 'string') {
    res.status(400).json({ success: false, message: 'name must be a string.' });
    return null;
  }
  const trimmed = name.trim();
  if (!/\p{L}/u.test(trimmed)) {
    res.status(400).json({ success: false, message: 'name must contain at least one letter.' });
    return null;
  }
  if (trimmed.length < 2 || trimmed.length > 60) {
    res.status(400).json({ success: false, message: 'name must be 2 to 60 characters after trimming.' });
    return null;
  }
  return trimmed.toUpperCase();
}

async function duplicateResponse(error, res, attemptedNameKey) {
  if (error.code !== 11000) return false;

  const duplicateField = error.keyPattern && Object.keys(error.keyPattern)[0];
  if (duplicateField === 'nameKey' || error.keyValue && error.keyValue.nameKey) {
    const nameKey = (error.keyValue && error.keyValue.nameKey) || attemptedNameKey;
    const existing = nameKey
      ? await Subject.findOne({ nameKey })
      : null;
    const message = existing
      ? `A subject named "${existing.name}" already exists.`
      : 'A subject with this name already exists.';
    res.status(409).json({ success: false, message });
    return true;
  }

  res.status(409).json({ success: false, message: 'A subject with this name already exists.' });
  return true;
}

async function findNameDuplicate(nameKey, excludeId) {
  const filter = { nameKey };
  if (excludeId) filter._id = { $ne: excludeId };
  return Subject.findOne(filter);
}

router.use(authenticate, requireRole('admin'));

router.get('/', asyncRoute(async (req, res) => {
  const filter = {};
  if (req.query.status !== undefined) {
    if (!['active', 'inactive'].includes(req.query.status)) {
      return res.status(400).json({ success: false, message: 'status must be active or inactive.' });
    }
    filter.status = req.query.status;
  }
  const subjects = await Subject.find(filter).sort({ name: 1 }).collation({ locale: 'en', strength: 2 });
  return res.json({ success: true, data: { subjects } });
}));

router.post('/', asyncRoute(async (req, res) => {
  if (!validateObjectBody(req.body, res)) return;
  if (!Object.prototype.hasOwnProperty.call(req.body, 'name')) {
    return res.status(400).json({ success: false, message: 'name is required.' });
  }

  const name = validateName(req.body.name, res);
  if (name === null) return;
  const status = req.body.status === undefined ? 'active' : req.body.status;
  if (!['active', 'inactive'].includes(status)) {
    return res.status(400).json({ success: false, message: 'status must be active or inactive.' });
  }

  const nameKey = normalizeName(name);
  const existing = await findNameDuplicate(nameKey);
  if (existing) {
    return res.status(409).json({
      success: false,
      message: `A subject named "${existing.name}" already exists.`
    });
  }

  try {
    const subject = await Subject.create({
      name,
      nameKey,
      status
    });
    return res.status(201).json({ success: true, data: { subject } });
  } catch (error) {
    if (await duplicateResponse(error, res, nameKey)) return;
    throw error;
  }
}));

router.get('/:id', asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Subject ID is invalid.' });
  }
  const subject = await Subject.findById(req.params.id);
  if (!subject) {
    return res.status(404).json({ success: false, message: 'Subject not found.' });
  }
  return res.json({ success: true, data: { subject } });
}));

router.patch('/:id', asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Subject ID is invalid.' });
  }
  if (!validateObjectBody(req.body, res)) return;
  if (!Object.prototype.hasOwnProperty.call(req.body, 'name')) {
    return res.status(400).json({ success: false, message: 'Provide a name to update.' });
  }

  const subject = await Subject.findById(req.params.id);
  if (!subject) {
    return res.status(404).json({ success: false, message: 'Subject not found.' });
  }

  const name = validateName(req.body.name, res);
  if (name === null) return;

  const nameKey = normalizeName(name);
  const duplicateName = await findNameDuplicate(nameKey, subject._id);
  if (duplicateName) {
    return res.status(409).json({
      success: false,
      message: `A subject named "${duplicateName.name}" already exists.`
    });
  }

  subject.name = name;
  subject.nameKey = nameKey;
  try {
    await subject.save();
    return res.json({ success: true, data: { subject } });
  } catch (error) {
    if (await duplicateResponse(error, res, nameKey)) return;
    throw error;
  }
}));

router.patch('/:id/status', asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Subject ID is invalid.' });
  }
  if (!validateObjectBody(req.body, res)) return;
  if (rejectUnknownFields(req.body, ['status'], res)) return;
  if (!['active', 'inactive'].includes(req.body.status)) {
    return res.status(400).json({ success: false, message: 'status must be active or inactive.' });
  }

  const subject = await Subject.findById(req.params.id);
  if (!subject) {
    return res.status(404).json({ success: false, message: 'Subject not found.' });
  }
  subject.status = req.body.status;
  await subject.save();
  return res.json({ success: true, data: { subject } });
}));

module.exports = router;
