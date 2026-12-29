const express = require('express');
const mongoose = require('mongoose');
const SchoolClass = require('../models/Class');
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

function validateText(value, field, res) {
  if (typeof value !== 'string') {
    res.status(400).json({ success: false, message: `${field} must be a string.` });
    return null;
  }
  const trimmed = value.trim();
  if (!/\p{L}/u.test(trimmed)) {
    res.status(400).json({ success: false, message: `${field} must contain at least one letter.` });
    return null;
  }
  if (trimmed.length < 2 || trimmed.length > 30) {
    res.status(400).json({ success: false, message: `${field} must be 2 to 30 characters after trimming.` });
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
      ? await SchoolClass.findOne({ nameKey })
      : null;
    const message = existing
      ? `A class named "${existing.name}" already exists.`
      : 'A class with this name already exists.';
    res.status(409).json({ success: false, message });
    return true;
  }

  res.status(409).json({ success: false, message: 'A class with this name already exists.' });
  return true;
}

async function findNameDuplicate(nameKey, excludeId) {
  const filter = { nameKey };
  if (excludeId) filter._id = { $ne: excludeId };
  return SchoolClass.findOne(filter);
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
  if (req.query.level !== undefined) {
    const level = validateText(req.query.level, 'level', res);
    if (level === null) return;
    filter.level = level;
  }
  const classes = await SchoolClass.find(filter)
    .sort({ name: 1 })
    .collation({ locale: 'en', strength: 2 });
  return res.json({ success: true, data: { classes } });
}));

router.post('/', asyncRoute(async (req, res) => {
  if (!validateObjectBody(req.body, res)) return;
  if (!Object.prototype.hasOwnProperty.call(req.body, 'name')) {
    return res.status(400).json({ success: false, message: 'name is required.' });
  }
  if (!Object.prototype.hasOwnProperty.call(req.body, 'level')) {
    return res.status(400).json({ success: false, message: 'level is required.' });
  }

  const name = validateText(req.body.name, 'name', res);
  if (name === null) return;
  const level = validateText(req.body.level, 'level', res);
  if (level === null) return;
  const status = req.body.status === undefined ? 'active' : req.body.status;
  if (!['active', 'inactive'].includes(status)) {
    return res.status(400).json({ success: false, message: 'status must be active or inactive.' });
  }

  const nameKey = normalizeName(name);
  const existing = await findNameDuplicate(nameKey);
  if (existing) {
    return res.status(409).json({
      success: false,
      message: `A class named "${existing.name}" already exists.`
    });
  }

  try {
    const schoolClass = await SchoolClass.create({ name, level, nameKey, status });
    return res.status(201).json({ success: true, data: { class: schoolClass } });
  } catch (error) {
    if (await duplicateResponse(error, res, nameKey)) return;
    throw error;
  }
}));

router.get('/:id', asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Class ID is invalid.' });
  }
  const schoolClass = await SchoolClass.findById(req.params.id);
  if (!schoolClass) {
    return res.status(404).json({ success: false, message: 'Class not found.' });
  }
  return res.json({ success: true, data: { class: schoolClass } });
}));

router.patch('/:id', asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Class ID is invalid.' });
  }
  if (!validateObjectBody(req.body, res)) return;
  if (!Object.prototype.hasOwnProperty.call(req.body, 'name')
    && !Object.prototype.hasOwnProperty.call(req.body, 'level')) {
    return res.status(400).json({ success: false, message: 'Provide name or level to update.' });
  }

  const schoolClass = await SchoolClass.findById(req.params.id);
  if (!schoolClass) {
    return res.status(404).json({ success: false, message: 'Class not found.' });
  }

  const name = Object.prototype.hasOwnProperty.call(req.body, 'name')
    ? validateText(req.body.name, 'name', res)
    : schoolClass.name;
  if (name === null) return;
  const level = Object.prototype.hasOwnProperty.call(req.body, 'level')
    ? validateText(req.body.level, 'level', res)
    : schoolClass.level;
  if (level === null) return;

  const nameKey = normalizeName(name);
  const duplicateName = await findNameDuplicate(nameKey, schoolClass._id);
  if (duplicateName) {
    return res.status(409).json({
      success: false,
      message: `A class named "${duplicateName.name}" already exists.`
    });
  }

  schoolClass.name = name;
  schoolClass.nameKey = nameKey;
  schoolClass.level = level;
  try {
    await schoolClass.save();
    return res.json({ success: true, data: { class: schoolClass } });
  } catch (error) {
    if (await duplicateResponse(error, res, nameKey)) return;
    throw error;
  }
}));

router.patch('/:id/status', asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Class ID is invalid.' });
  }
  if (!validateObjectBody(req.body, res)) return;
  if (rejectUnknownFields(req.body, ['status'], res)) return;
  if (!['active', 'inactive'].includes(req.body.status)) {
    return res.status(400).json({ success: false, message: 'status must be active or inactive.' });
  }

  const schoolClass = await SchoolClass.findById(req.params.id);
  if (!schoolClass) {
    return res.status(404).json({ success: false, message: 'Class not found.' });
  }
  schoolClass.status = req.body.status;
  await schoolClass.save();
  return res.json({ success: true, data: { class: schoolClass } });
}));

module.exports = router;
