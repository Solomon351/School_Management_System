const express = require('express');
const mongoose = require('mongoose');
const Session = require('../models/Session');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();
const termNames = ['First', 'Second', 'Third'];
const sessionFields = ['name', 'terms', 'isCurrent'];
const editableFields = ['name', 'terms'];

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function rejectUnknownFields(value, allowedFields, prefix, res) {
  for (const field of Object.keys(value)) {
    if (!allowedFields.includes(field)) {
      res.status(400).json({
        success: false,
        message: `Unknown field: ${prefix}${field}`
      });
      return true;
    }
  }
  return false;
}

function parseIsoDate(value, field, res) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    res.status(400).json({
      success: false,
      message: `${field} must be a valid ISO date in YYYY-MM-DD format.`
    });
    return null;
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) {
    res.status(400).json({
      success: false,
      message: `${field} must be a valid ISO date in YYYY-MM-DD format.`
    });
    return null;
  }
  return date;
}

function validateName(name, res) {
  if (typeof name !== 'string' || !/^\d{4}\/\d{4}$/.test(name)) {
    res.status(400).json({
      success: false,
      message: 'name must use YYYY/YYYY format with consecutive school years.'
    });
    return null;
  }

  const [firstYear, secondYear] = name.split('/').map(Number);
  if (secondYear !== firstYear + 1) {
    res.status(400).json({
      success: false,
      message: 'name must use YYYY/YYYY format with consecutive school years.'
    });
    return null;
  }
  return firstYear;
}

function validateTerms(terms, firstYear, res) {
  if (!Array.isArray(terms) || terms.length !== 3) {
    res.status(400).json({
      success: false,
      message: 'terms must contain exactly First, Second, and Third terms in order.'
    });
    return null;
  }

  const validatedTerms = [];
  for (let index = 0; index < terms.length; index += 1) {
    const term = terms[index];
    if (!term || typeof term !== 'object' || Array.isArray(term)) {
      res.status(400).json({
        success: false,
        message: `terms[${index}] must be an object.`
      });
      return null;
    }
    if (rejectUnknownFields(term, ['name', 'startDate', 'endDate'], `terms[${index}].`, res)) {
      return null;
    }
    if (term.name !== termNames[index]) {
      res.status(400).json({
        success: false,
        message: `terms[${index}].name must be ${termNames[index]}.`
      });
      return null;
    }

    const startDate = parseIsoDate(term.startDate, `terms[${index}].startDate`, res);
    if (!startDate) return null;
    const endDate = parseIsoDate(term.endDate, `terms[${index}].endDate`, res);
    if (!endDate) return null;
    if (endDate <= startDate) {
      res.status(400).json({
        success: false,
        message: `${termNames[index]} term endDate must be after startDate.`
      });
      return null;
    }

    const schoolYearStart = Date.UTC(firstYear, 8, 1);
    const nextSchoolYearStart = Date.UTC(firstYear + 1, 8, 1);
    if (
      startDate.getTime() < schoolYearStart
      || endDate.getTime() >= nextSchoolYearStart
    ) {
      res.status(400).json({
        success: false,
        message: `${termNames[index]} term dates must fall within the session school year (September through August).`
      });
      return null;
    }

    if (index > 0 && startDate <= validatedTerms[index - 1].endDate) {
      res.status(400).json({
        success: false,
        message: 'Terms must follow in order and must not overlap.'
      });
      return null;
    }

    validatedTerms.push({ name: termNames[index], startDate, endDate });
  }

  return validatedTerms;
}

function validateObjectBody(body, res) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ success: false, message: 'Request body must be a JSON object.' });
    return false;
  }
  return true;
}

function validId(id) {
  return /^[a-f\d]{24}$/i.test(id) && mongoose.Types.ObjectId.isValid(id);
}

function handleDuplicate(error, res) {
  if (error.code !== 11000) return false;
  const duplicateField = error.keyPattern && Object.keys(error.keyPattern)[0];
  const message = duplicateField === 'isCurrent'
    ? 'Another session became current. Please retry.'
    : 'A session with this name already exists.';
  res.status(409).json({ success: false, message });
  return true;
}

async function setCurrentSession(sessionId, createData) {
  const transaction = await mongoose.startSession();
  try {
    let result;
    await transaction.withTransaction(async () => {
      await Session.updateMany(
        { isCurrent: true },
        { $set: { isCurrent: false } },
        { session: transaction }
      );

      if (createData) {
        const [created] = await Session.create([createData], { session: transaction });
        result = created;
      } else {
        result = await Session.findByIdAndUpdate(
          sessionId,
          { $set: { isCurrent: true } },
          { new: true, runValidators: true, session: transaction }
        );
        if (!result) {
          const error = new Error('Session not found.');
          error.status = 404;
          throw error;
        }
      }
    });
    return result;
  } finally {
    await transaction.endSession();
  }
}

router.use(authenticate, requireRole('admin'));

router.get('/', asyncRoute(async (req, res) => {
  const sessions = await Session.find().sort({ name: -1 });
  res.json({ success: true, data: { sessions } });
}));

router.post('/', asyncRoute(async (req, res) => {
  if (!validateObjectBody(req.body, res)) return;
  if (rejectUnknownFields(req.body, sessionFields, '', res)) return;
  if (!Object.prototype.hasOwnProperty.call(req.body, 'name')) {
    return res.status(400).json({ success: false, message: 'name is required.' });
  }
  if (!Object.prototype.hasOwnProperty.call(req.body, 'terms')) {
    return res.status(400).json({ success: false, message: 'terms is required.' });
  }
  if (
    Object.prototype.hasOwnProperty.call(req.body, 'isCurrent')
    && typeof req.body.isCurrent !== 'boolean'
  ) {
    return res.status(400).json({ success: false, message: 'isCurrent must be a boolean.' });
  }

  const firstYear = validateName(req.body.name, res);
  if (firstYear === null) return;
  const terms = validateTerms(req.body.terms, firstYear, res);
  if (!terms) return;

  const sessionData = {
    name: req.body.name,
    terms,
    isCurrent: req.body.isCurrent === true
  };
  try {
    const session = sessionData.isCurrent
      ? await setCurrentSession(null, sessionData)
      : await Session.create(sessionData);
    return res.status(201).json({ success: true, data: { session } });
  } catch (error) {
    if (handleDuplicate(error, res)) return;
    throw error;
  }
}));

router.get('/:id', asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Session ID is invalid.' });
  }
  const session = await Session.findById(req.params.id);
  if (!session) {
    return res.status(404).json({ success: false, message: 'Session not found.' });
  }
  return res.json({ success: true, data: { session } });
}));

router.patch('/:id', asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Session ID is invalid.' });
  }
  if (!validateObjectBody(req.body, res)) return;
  if (rejectUnknownFields(req.body, editableFields, '', res)) return;
  if (Object.keys(req.body).length === 0) {
    return res.status(400).json({ success: false, message: 'Provide name or terms to update.' });
  }

  const session = await Session.findById(req.params.id);
  if (!session) {
    return res.status(404).json({ success: false, message: 'Session not found.' });
  }

  const name = Object.prototype.hasOwnProperty.call(req.body, 'name')
    ? req.body.name
    : session.name;
  const firstYear = validateName(name, res);
  if (firstYear === null) return;
  const terms = Object.prototype.hasOwnProperty.call(req.body, 'terms')
    ? validateTerms(req.body.terms, firstYear, res)
    : validateTerms(session.terms.map((term) => ({
      name: term.name,
      startDate: term.startDate.toISOString().slice(0, 10),
      endDate: term.endDate.toISOString().slice(0, 10)
    })), firstYear, res);
  if (!terms) return;

  try {
    session.name = name;
    session.terms = terms;
    await session.save();
    return res.json({ success: true, data: { session } });
  } catch (error) {
    if (handleDuplicate(error, res)) return;
    throw error;
  }
}));

router.post('/:id/current', asyncRoute(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Session ID is invalid.' });
  }
  if (req.body !== undefined && !validateObjectBody(req.body, res)) return;
  if (req.body && Object.keys(req.body).length > 0) {
    if (rejectUnknownFields(req.body, [], '', res)) return;
  }

  try {
    const session = await setCurrentSession(req.params.id, null);
    return res.json({ success: true, data: { session } });
  } catch (error) {
    if (handleDuplicate(error, res)) return;
    throw error;
  }
}));

module.exports = router;
