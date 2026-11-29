const express = require('express');
const mongoose = require('mongoose');
const { authenticate, requireRole } = require('../middleware/auth');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const Parent = require('../models/Parent');
const User = require('../models/User');
const { nextId } = require('../utils/ids');
const { generateTemporaryPassword, hashPassword, validatePassword } = require('../utils/passwords');
const normalizePhone = require('../utils/normalizePhone');

const models = { student: Student, teacher: Teacher, parent: Parent };
const profileModels = { teacher: Teacher, parent: Parent };
const idFields = { student: 'studentId', teacher: 'staffId' };
const emailCollation = { locale: 'en', strength: 2 };

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function requireBody(req) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    throw httpError(400, 'A JSON object is required.');
  }
  return req.body;
}

function requiredText(body, key, label = key) {
  const value = body[key];
  if (typeof value !== 'string' || !value.trim()) {
    throw httpError(400, `${label} is required.`);
  }
  return value.trim();
}

function optionalText(body, key, label = key) {
  if (body[key] === undefined || body[key] === null || body[key] === '') return '';
  if (typeof body[key] !== 'string') throw httpError(400, `${label} must be text.`);
  return body[key].trim();
}

function requiredPhone(body, key, label = 'Phone number') {
  const phone = normalizePhone(requiredText(body, key, label), label);
  if (!phone) throw httpError(400, `${label} is required.`);
  return phone;
}

function optionalPhone(body, key = 'phoneNumber', label = 'Phone number') {
  const value = optionalText(body, key, label);
  return normalizePhone(value, label);
}

function validateEmail(value, label = 'Email') {
  if (typeof value !== 'string' || value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    throw httpError(400, `${label} must be a valid email address.`);
  }
  return value.trim().toLowerCase();
}

function optionalEmail(body, key = 'email') {
  const value = optionalText(body, key, 'Email');
  return value ? validateEmail(value) : '';
}

function accountRequested(body) {
  const value = body.createLoginAccount;
  if (value === undefined) return false;
  if (value === true || value === 'Yes') return true;
  if (value === false || value === 'No') return false;
  throw httpError(400, 'Create login account must be Yes or No.');
}

function passwordFor(body) {
  if (body.password === undefined) {
    return undefined;
  }
  return validatePassword(body.password);
}

async function phoneAlreadyExists(Model, field, phone, excludedId) {
  if (!phone) return false;
  const filter = { [field]: { $type: 'string', $ne: '' } };
  if (excludedId) filter._id = { $ne: excludedId };
  const records = await Model.find(filter).select(field).lean();

  for (const record of records) {
    let existingPhone;
    try {
      existingPhone = normalizePhone(record[field], 'Phone number');
    } catch (error) {
      if (error.status !== 400) throw error;
      continue;
    }
    if (existingPhone === phone) return true;
  }
  return false;
}

async function ensureUserIdentifiers({ email, phone, loginId }, excludedUserId) {
  const exclude = excludedUserId ? { _id: { $ne: excludedUserId } } : {};
  if (email) {
    const duplicateEmail = await User.exists({ email, ...exclude }).collation(emailCollation);
    if (duplicateEmail) throw httpError(409, 'Email is already in use.');
  }
  if (await phoneAlreadyExists(User, 'phone', phone, excludedUserId)) {
    throw httpError(409, 'Phone number is already in use.');
  }
  if (loginId && await User.exists({ loginId: loginId.toUpperCase(), ...exclude })) {
    throw httpError(409, 'Login ID is already in use.');
  }
}

async function ensureProfileIdentifiers(kind, { email, phone }, excludedProfileId, excludedUserId, loginId = '') {
  const Model = profileModels[kind];
  if (!Model) return;

  const excludeProfile = excludedProfileId ? { _id: { $ne: excludedProfileId } } : {};
  if (email) {
    const duplicateEmail = await Model.exists({ email, ...excludeProfile }).collation(emailCollation);
    if (duplicateEmail) throw httpError(409, 'Email is already in use.');
  }
  if (await phoneAlreadyExists(Model, 'phoneNumber', phone, excludedProfileId)) {
    throw httpError(409, 'Phone number is already in use.');
  }
  await ensureUserIdentifiers({ email, phone, loginId }, excludedUserId);
}

async function createLoginAccount(kind, profile, suppliedPassword) {
  const email = kind === 'student' ? '' : profile.email || '';
  const phone = kind === 'student' ? '' : profile.phoneNumber || '';
  if (kind === 'parent' && !email && !phone) {
    throw httpError(400, 'A parent login account requires an email address or phone number.');
  }

  const loginId = kind === 'student'
    ? profile.studentId
    : kind === 'teacher'
      ? profile.staffId
      : email || phone;

  if (kind === 'student') {
    await ensureUserIdentifiers({ loginId });
  } else {
    await ensureProfileIdentifiers(kind, { email, phone }, profile._id, undefined, loginId);
  }
  const identity = { loginId, email };
  const passwordWasGenerated = suppliedPassword === undefined;
  const password = passwordWasGenerated
    ? generateTemporaryPassword(10, identity)
    : validatePassword(suppliedPassword, identity);

  let user;
  try {
    user = await User.create({
      name: `${profile.firstName} ${profile.lastName}`,
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
      loginId,
      passwordHash: await hashPassword(password),
      role: kind,
      mustChangePassword: true,
      status: profile.status === 'active' ? 'active' : 'inactive'
    });
    profile.user = user._id;
    await profile.save();
  } catch (error) {
    if (user) await User.deleteOne({ _id: user._id });
    throw error;
  }

  return {
    user,
    temporaryPassword: passwordWasGenerated ? password : null,
    passwordShownOnce: passwordWasGenerated
  };
}

function loginResponseFields(login) {
  return {
    createdLogin: Boolean(login),
    temporaryPassword: login ? login.temporaryPassword : null,
    passwordShownOnce: Boolean(login && login.passwordShownOnce)
  };
}

function commonProfile(record, kind) {
  const result = {
    id: String(record._id),
    firstName: record.firstName,
    lastName: record.lastName,
    status: record.status,
    hasLoginAccount: Boolean(record.user),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt
  };
  if (kind === 'student') {
    return {
      ...result,
      studentId: record.studentId,
      registrationNumber: record.registrationNumber || '',
      gender: record.gender,
      dateOfBirth: record.dateOfBirth && record.dateOfBirth.toISOString().slice(0, 10),
      className: record.className,
      classId: record.classId ? String(record.classId) : null,
      email: record.email || '',
      phoneNumber: record.phoneNumber || '',
      stateOfOrigin: record.stateOfOrigin,
      localGovernment: record.localGovernment,
      parentName: record.parentName,
      parentPhone: record.parentPhone,
      parents: record.parents
    };
  }
  if (kind === 'teacher') {
    const classes = [record.assignedClass, record.formTeacherOf].filter(Boolean);
    return {
      ...result,
      staffId: record.staffId,
      gender: record.gender,
      email: record.email || '',
      phoneNumber: record.phoneNumber,
      subjects: record.subjects,
      assignedClass: record.assignedClass,
      formTeacherOf: record.formTeacherOf || '',
      classes: Array.from(new Set(classes))
    };
  }
  return {
    ...result,
    relationship: record.relationship,
    phoneNumber: record.phoneNumber || '',
    email: record.email || '',
    stateOfOrigin: record.stateOfOrigin,
    localGovernment: record.localGovernment,
    address: record.address || '',
    children: (record.children || []).map((child) => {
      if (!child || !child.firstName) return child;
      return {
        id: String(child._id),
        name: `${child.firstName} ${child.lastName}`,
        studentId: child.studentId,
        className: child.className
      };
    })
  };
}

function regex(value) {
  return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}

function studentLookupFilter(value) {
  const search = value.trim();
  const terms = [
    { studentId: regex(search) },
    { registrationNumber: regex(search) },
    { firstName: regex(search) },
    { lastName: regex(search) }
  ];
  const nameParts = search.split(/\s+/).filter(Boolean);
  if (nameParts.length > 1) {
    terms.push({ firstName: regex(nameParts[0]), lastName: regex(nameParts.slice(1).join(' ')) });
  }
  return { $or: terms };
}

async function findChild(value) {
  if (typeof value !== 'string' || !value.trim()) {
    throw httpError(400, 'A student name, registration number, or Student ID is required.');
  }
  const lookup = value.trim();
  if (mongoose.isValidObjectId(lookup)) {
    const student = await Student.findById(lookup);
    if (student) return student;
  }
  const exactMatch = await Student.findOne({
    $or: [{ studentId: lookup }, { registrationNumber: lookup }]
  });
  if (exactMatch) return exactMatch;
  const matches = await Student.find(studentLookupFilter(lookup)).limit(2);
  if (!matches.length) throw httpError(404, 'No student matches the supplied child identifier.');
  if (matches.length > 1) throw httpError(409, 'More than one student matches. Use the Student ID or registration number.');
  return matches[0];
}

async function findRecord(kind, id) {
  const Model = models[kind];
  if (mongoose.isValidObjectId(id)) {
    const byId = await Model.findById(id);
    if (byId) return byId;
  }
  const idField = idFields[kind];
  if (idField) {
    const byPublicId = await Model.findOne({ [idField]: id });
    if (byPublicId) return byPublicId;
  }
  throw httpError(404, `${kind.charAt(0).toUpperCase()}${kind.slice(1)} not found.`);
}

function pagination(req) {
  const page = req.query.page === undefined ? 1 : Number(req.query.page);
  const limit = req.query.limit === undefined ? 10 : Number(req.query.limit);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw httpError(400, 'Page must be a positive integer and limit must be between 1 and 100.');
  }
  return { page, limit };
}

function statusFilter(kind, value) {
  if (value === undefined || value === '') return null;
  const status = String(value).toLowerCase();
  const allowed = kind === 'student'
    ? ['active', 'inactive', 'promoted', 'repeated', 'graduated', 'transferred', 'withdrawn']
    : ['active', 'inactive'];
  if (!allowed.includes(status)) throw httpError(400, 'Status is not valid.');
  return status;
}

async function listRecords(kind, req, res) {
  const Model = models[kind];
  const { page, limit } = pagination(req);
  const filter = {};
  const status = statusFilter(kind, req.query.status);
  if (status) filter.status = status;
  if (kind === 'student' && req.query.classId) {
    if (!mongoose.isValidObjectId(req.query.classId)) throw httpError(400, 'classId is not valid.');
    filter.classId = req.query.classId;
  }
  if (req.query.search !== undefined && String(req.query.search).trim()) {
    const search = regex(String(req.query.search).trim());
    if (kind === 'student') {
      filter.$or = [
        { firstName: search },
        { lastName: search },
        { studentId: search },
        { registrationNumber: search },
        { parentName: search }
      ];
    } else if (kind === 'teacher') {
      filter.$or = [
        { firstName: search },
        { lastName: search },
        { staffId: search },
        { email: search },
        { phoneNumber: search }
      ];
    } else {
      filter.$or = [
        { firstName: search },
        { lastName: search },
        { email: search },
        { phoneNumber: search },
        { stateOfOrigin: search }
      ];
    }
  }
  let query = Model.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit);
  if (kind === 'parent') query = query.populate('children', 'firstName lastName studentId className');
  const [records, total] = await Promise.all([query, Model.countDocuments(filter)]);
  res.json({
    success: true,
    data: {
      items: records.map((record) => commonProfile(record, kind)),
      page,
      limit,
      total
    }
  });
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw httpError(400, 'Date of birth must be a valid date in YYYY-MM-DD format.');
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw httpError(400, 'Date of birth is not a valid date.');
  }
  if (date > new Date()) throw httpError(400, 'Date of birth cannot be in the future.');
  return date;
}

function dateOfBirthValue(body) {
  return body.dateOfBirth !== undefined ? body.dateOfBirth : body.dob;
}

async function ensureRegistrationNumberAvailable(registrationNumber, excludedId) {
  if (!registrationNumber) return;
  const filter = { registrationNumber };
  if (excludedId) filter._id = { $ne: excludedId };
  if (await Student.exists(filter)) throw httpError(409, 'This registration number is already used');
}

async function findStudentWithEmail(email, excludedId) {
  if (!email) return null;
  const filter = { email };
  if (excludedId) filter._id = { $ne: excludedId };
  return Student.findOne(filter)
    .collation(emailCollation)
    .select('studentId')
    .lean();
}

function studentEmailConflict(student) {
  return httpError(409, `This email already belongs to student ${student.studentId}`);
}

async function ensureStudentEmailAvailable(email, excludedId) {
  const student = await findStudentWithEmail(email, excludedId);
  if (student) throw studentEmailConflict(student);
}

function isDuplicateField(error, field) {
  return error.code === 11000 && (
    Boolean(error.keyPattern && error.keyPattern[field])
    || Boolean(error.keyValue && Object.prototype.hasOwnProperty.call(error.keyValue, field))
    || String(error.message || '').includes(`${field}_1`)
    || (field === 'email' && String(error.message || '').includes('student_email_unique_when_set'))
  );
}

async function findStudentWithPhone(phone, excludedId) {
  if (!phone) return null;
  const filter = { phoneNumber: { $type: 'string', $ne: '' } };
  if (excludedId) filter._id = { $ne: excludedId };
  const students = await Student.find(filter)
    .select('studentId firstName lastName phoneNumber')
    .sort({ studentId: 1 })
    .lean();

  for (const student of students) {
    let existingPhone;
    try {
      existingPhone = normalizePhone(student.phoneNumber, 'Student phone');
    } catch (error) {
      if (error.status !== 400) throw error;
      continue;
    }
    if (existingPhone === phone) return student;
  }
  return null;
}

function studentPhoneConflict(student) {
  return httpError(
    409,
    `This phone number already belongs to student ${student.studentId} (${student.firstName} ${student.lastName})`
  );
}

async function ensureStudentPhoneAvailable(phone, excludedId) {
  const student = await findStudentWithPhone(phone, excludedId);
  if (student) throw studentPhoneConflict(student);
}

async function handleStudentPhoneDuplicate(error, phone, excludedId) {
  if (!isDuplicateField(error, 'phoneNumber')) throw error;
  const student = await findStudentWithPhone(phone, excludedId);
  if (!student) throw error;
  throw studentPhoneConflict(student);
}

async function handleStudentEmailDuplicate(error, email, excludedId) {
  if (!isDuplicateField(error, 'email')) throw error;
  const student = await findStudentWithEmail(email, excludedId);
  if (!student) throw error;
  throw studentEmailConflict(student);
}

function registrationNumberValue(body) {
  return body.registrationNumber !== undefined ? body.registrationNumber : body.regNo;
}

function studentPhone(body) {
  const hasPhone = body.phone !== undefined && body.phone !== null && body.phone !== '';
  const hasPhoneNumber = body.phoneNumber !== undefined && body.phoneNumber !== null && body.phoneNumber !== '';
  if (hasPhone && hasPhoneNumber) {
    throw httpError(400, 'Provide either phone or phoneNumber for the student phone, not both.');
  }
  return optionalPhone(body, hasPhoneNumber ? 'phoneNumber' : 'phone', 'Student phone');
}

async function createStudent(body, res) {
  const createAccount = accountRequested(body);
  const temporaryPassword = createAccount ? passwordFor(body) : undefined;
  const firstName = requiredText(body, 'firstName', 'First name');
  const lastName = requiredText(body, 'lastName', 'Last name');
  const email = optionalEmail(body);
  const phoneNumber = studentPhone(body);
  const parentPhone = requiredPhone(body, 'parentPhone', 'Parent/guardian phone');
  const registrationNumber = optionalText(
    { registrationNumber: registrationNumberValue(body) },
    'registrationNumber',
    'Registration number'
  );
  await ensureRegistrationNumberAvailable(registrationNumber);
  await ensureStudentPhoneAvailable(phoneNumber);
  await ensureStudentEmailAvailable(email);
  const student = new Student({
    studentId: await nextId('student'),
    ...(registrationNumber ? { registrationNumber } : {}),
    firstName,
    lastName,
    gender: requiredText(body, 'gender', 'Gender'),
    dateOfBirth: validDate(dateOfBirthValue(body)),
    className: requiredText(body, 'className', 'Class'),
    ...(body.classId ? { classId: body.classId } : {}),
    ...(email ? { email } : {}),
    ...(phoneNumber ? { phoneNumber } : {}),
    stateOfOrigin: requiredText(body, 'stateOfOrigin', 'State of origin'),
    localGovernment: requiredText(body, 'localGovernment', 'Local government'),
    parentName: requiredText(body, 'parentName', 'Parent/guardian name'),
    parentPhone
  });
  try {
    await student.save();
  } catch (error) {
    if (email && isDuplicateField(error, 'email')) {
      await handleStudentEmailDuplicate(error, email);
    }
    if (phoneNumber && isDuplicateField(error, 'phoneNumber')) {
      await handleStudentPhoneDuplicate(error, phoneNumber);
    }
    throw error;
  }

  try {
    let login = null;
    if (createAccount) {
      login = await createLoginAccount('student', student, temporaryPassword);
    }
    res.status(201).json({
      success: true,
      data: {
        student: commonProfile(student, 'student'),
        ...loginResponseFields(login)
      }
    });
  } catch (error) {
    if (student.user) await User.deleteOne({ _id: student.user });
    await Student.deleteOne({ _id: student._id });
    throw error;
  }
}

async function createTeacher(body, res) {
  const createAccount = accountRequested(body);
  const temporaryPassword = createAccount ? passwordFor(body) : undefined;
  const firstName = requiredText(body, 'firstName', 'First name');
  const lastName = requiredText(body, 'lastName', 'Last name');
  const email = validateEmail(requiredText(body, 'email', 'Email'));
  const phoneNumber = requiredPhone(body, 'phoneNumber', 'Phone number');
  const subjects = body.subjects;
  if (!Array.isArray(subjects) || subjects.length === 0 || subjects.some((item) => typeof item !== 'string' || !item.trim())) {
    throw httpError(400, 'Select at least one subject.');
  }
  await ensureProfileIdentifiers('teacher', { email, phone: phoneNumber });
  const teacher = new Teacher({
    staffId: await nextId('staff'),
    firstName,
    lastName,
    gender: requiredText(body, 'gender', 'Gender'),
    email,
    phoneNumber,
    subjects: subjects.map((item) => item.trim()),
    assignedClass: requiredText(body, 'assignedClass', 'Assigned class'),
    formTeacherOf: optionalText(body, 'formTeacherOf', 'Form teacher class')
  });
  await teacher.save();

  try {
    let login = null;
    if (createAccount) {
      login = await createLoginAccount('teacher', teacher, temporaryPassword);
    }
    res.status(201).json({
      success: true,
      data: {
        teacher: commonProfile(teacher, 'teacher'),
        ...loginResponseFields(login)
      }
    });
  } catch (error) {
    if (teacher.user) await User.deleteOne({ _id: teacher.user });
    await Teacher.deleteOne({ _id: teacher._id });
    throw error;
  }
}

async function createParent(body, res) {
  const createAccount = accountRequested(body);
  const temporaryPassword = createAccount ? passwordFor(body) : undefined;
  const firstName = requiredText(body, 'firstName', 'First name');
  const lastName = requiredText(body, 'lastName', 'Last name');
  const email = optionalEmail(body);
  const phoneNumber = optionalPhone(body);
  await ensureProfileIdentifiers('parent', { email, phone: phoneNumber });
  if (createAccount && !email && !phoneNumber) {
    throw httpError(400, 'A parent login account requires an email address or phone number.');
  }
  const child = await findChild(requiredText(body, 'linkChild', 'Child'));
  const parent = new Parent({
    firstName,
    lastName,
    relationship: requiredText(body, 'relationship', 'Relationship'),
    ...(phoneNumber ? { phoneNumber } : {}),
    ...(email ? { email } : {}),
    stateOfOrigin: requiredText(body, 'stateOfOrigin', 'State of origin'),
    localGovernment: requiredText(body, 'localGovernment', 'Local government'),
    children: [child._id]
  });
  try {
    await parent.save();
    child.parents.addToSet(parent._id);
    await child.save();
    let login = null;
    if (createAccount) {
      login = await createLoginAccount('parent', parent, temporaryPassword);
    }
    await parent.populate('children', 'firstName lastName studentId className');
    res.status(201).json({
      success: true,
      data: {
        parent: commonProfile(parent, 'parent'),
        ...loginResponseFields(login)
      }
    });
  } catch (error) {
    child.parents.pull(parent._id);
    if (parent.isNew === false) await child.save();
    if (parent.user) await User.deleteOne({ _id: parent.user });
    await Parent.deleteOne({ _id: parent._id });
    throw error;
  }
}

function assignOptional(body, key, target, targetKey = key) {
  if (body[key] === undefined) return;
  if (typeof body[key] !== 'string') throw httpError(400, `${key} must be text.`);
  target[targetKey] = body[key].trim();
}

async function editRecord(kind, record, body) {
  const user = record.user ? await User.findById(record.user) : null;
  const originalEmail = record.email;
  const originalPhoneNumber = record.phoneNumber;
  let changedEmail;
  let changedPhone;

  if (kind === 'student') {
    assignOptional(body, 'firstName', record);
    assignOptional(body, 'lastName', record);
    assignOptional(body, 'gender', record);
    assignOptional(body, 'className', record);
    assignOptional(body, 'stateOfOrigin', record);
    assignOptional(body, 'localGovernment', record);
    assignOptional(body, 'parentName', record);
    if (body.dateOfBirth !== undefined || body.dob !== undefined) {
      record.dateOfBirth = validDate(dateOfBirthValue(body));
    }
    if (body.classId !== undefined) {
      if (body.classId && !mongoose.isValidObjectId(body.classId)) throw httpError(400, 'classId is not valid.');
      record.classId = body.classId || null;
    }
    if (body.registrationNumber !== undefined || body.regNo !== undefined) {
      const registrationNumber = optionalText(
        { registrationNumber: registrationNumberValue(body) },
        'registrationNumber',
        'Registration number'
      );
      await ensureRegistrationNumberAvailable(registrationNumber, record._id);
      record.registrationNumber = registrationNumber || undefined;
    }
    if (body.parentPhone !== undefined) {
      record.parentPhone = requiredPhone(body, 'parentPhone', 'Parent/guardian phone');
    }
    if (body.phone !== undefined || body.phoneNumber !== undefined) {
      changedPhone = studentPhone(body);
      await ensureStudentPhoneAvailable(changedPhone, record._id);
      record.phoneNumber = changedPhone || undefined;
    }
    if (body.email !== undefined) {
      changedEmail = optionalEmail(body);
      await ensureStudentEmailAvailable(changedEmail, record._id);
      record.email = changedEmail || undefined;
    }
  } else if (kind === 'teacher') {
    assignOptional(body, 'firstName', record);
    assignOptional(body, 'lastName', record);
    assignOptional(body, 'gender', record);
    assignOptional(body, 'assignedClass', record);
    assignOptional(body, 'formTeacherOf', record);
    if (body.subjects !== undefined) {
      if (!Array.isArray(body.subjects) || body.subjects.length === 0
        || body.subjects.some((item) => typeof item !== 'string' || !item.trim())) {
        throw httpError(400, 'Select at least one subject.');
      }
      record.subjects = body.subjects.map((item) => item.trim());
    }
    if (body.email !== undefined) {
      changedEmail = validateEmail(requiredText(body, 'email', 'Email'));
      record.email = changedEmail;
    }
    if (body.phoneNumber !== undefined) {
      changedPhone = requiredPhone(body, 'phoneNumber', 'Phone number');
      record.phoneNumber = changedPhone;
    }
  } else {
    assignOptional(body, 'firstName', record);
    assignOptional(body, 'lastName', record);
    assignOptional(body, 'relationship', record);
    assignOptional(body, 'stateOfOrigin', record);
    assignOptional(body, 'localGovernment', record);
    assignOptional(body, 'address', record);
    if (body.email !== undefined) {
      const value = optionalEmail(body);
      if (user && !value && !record.phoneNumber) {
        throw httpError(400, 'A parent with a login account must keep an email address or phone number.');
      }
      changedEmail = value;
      record.email = value || undefined;
    }
    if (body.phoneNumber !== undefined) {
      changedPhone = optionalPhone(body, 'phoneNumber', 'Phone number');
      if (user && !changedPhone && !record.email) {
        throw httpError(400, 'A parent with a login account must keep an email address or phone number.');
      }
      record.phoneNumber = changedPhone || undefined;
    }
  }

  if ((kind === 'teacher' || kind === 'parent')
    && (changedEmail !== undefined || changedPhone !== undefined)) {
    const loginId = user
      ? kind === 'parent'
        ? record.email || record.phoneNumber || ''
        : user.loginId
      : '';
    await ensureProfileIdentifiers(
      kind,
      {
        email: changedEmail === undefined ? '' : changedEmail || '',
        phone: changedPhone === undefined ? '' : changedPhone || ''
      },
      record._id,
      user ? user._id : undefined,
      loginId
    );
  }

  try {
    await record.save();
  } catch (error) {
    if (kind === 'student' && changedEmail && isDuplicateField(error, 'email')) {
      await handleStudentEmailDuplicate(error, changedEmail, record._id);
    }
    if (kind === 'student' && changedPhone && isDuplicateField(error, 'phoneNumber')) {
      await handleStudentPhoneDuplicate(error, changedPhone, record._id);
    }
    throw error;
  }
  if (user) {
    if (kind !== 'student') {
      if (changedEmail !== undefined) user.email = changedEmail || undefined;
      if (changedPhone !== undefined) user.phone = changedPhone || undefined;
    } else {
      user.email = undefined;
      user.phone = undefined;
    }
    if (kind === 'parent') user.loginId = record.email || record.phoneNumber;
    user.name = `${record.firstName} ${record.lastName}`;
    try {
      await user.save();
    } catch (error) {
      if (error.code === 11000 && (kind === 'teacher' || kind === 'parent')) {
        record.email = originalEmail;
        record.phoneNumber = originalPhoneNumber;
        await record.save();
      }
      throw error;
    }
  }
  return record;
}

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function createPeopleRouter(kind) {
  const router = express.Router();
  const label = kind.charAt(0).toUpperCase() + kind.slice(1);
  router.use(authenticate, requireRole('admin'));

  router.post('/', asyncRoute(async (req, res) => {
    const body = requireBody(req);
    if (kind === 'student') return createStudent(body, res);
    if (kind === 'teacher') return createTeacher(body, res);
    return createParent(body, res);
  }));

  router.get('/', asyncRoute((req, res) => listRecords(kind, req, res)));

  router.get('/:id', asyncRoute(async (req, res) => {
    let record = await findRecord(kind, req.params.id);
    if (kind === 'parent') record = await record.populate('children', 'firstName lastName studentId className');
    res.json({
      success: true,
      data: { [kind]: commonProfile(record, kind) }
    });
  }));

  router.patch('/:id/status', asyncRoute(async (req, res) => {
    const body = requireBody(req);
    const status = typeof body.status === 'string' ? body.status.toLowerCase() : '';
    if (!['active', 'inactive'].includes(status)) {
      throw httpError(400, 'Status must be active or inactive.');
    }
    const record = await findRecord(kind, req.params.id);
    if (status === 'inactive' && record.user) {
      await User.updateOne(
        { _id: record.user },
        { $set: { status }, $inc: { tokenVersion: 1 } }
      );
    }
    record.status = status;
    await record.save();
    if (status === 'active' && record.user) {
      await User.updateOne({ _id: record.user }, { $set: { status } });
    }
    res.json({ success: true, data: { [kind]: commonProfile(record, kind) } });
  }));

  router.patch('/:id', asyncRoute(async (req, res) => {
    const body = requireBody(req);
    const record = await findRecord(kind, req.params.id);
    await editRecord(kind, record, body);
    if (kind === 'parent') await record.populate('children', 'firstName lastName studentId className');
    res.json({ success: true, data: { [kind]: commonProfile(record, kind) } });
  }));

  router.post('/:id/login-account', asyncRoute(async (req, res) => {
    const body = req.body === undefined ? {} : requireBody(req);
    const record = await findRecord(kind, req.params.id);
    if (record.user) throw httpError(409, `${label} already has a login account.`);
    const password = passwordFor(body);
    const login = await createLoginAccount(kind, record, password);
    res.status(201).json({
      success: true,
      data: { [kind]: commonProfile(record, kind), ...loginResponseFields(login) }
    });
  }));

  if (kind === 'parent') {
    router.post('/:id/children', asyncRoute(async (req, res) => {
      const body = requireBody(req);
      const parent = await findRecord(kind, req.params.id);
      const childValue = body.studentId || body.childId || body.id;
      const child = await findChild(childValue);
      if (parent.children.some((id) => String(id) === String(child._id))) {
        throw httpError(409, 'This student is already linked to the parent.');
      }
      parent.children.addToSet(child._id);
      child.parents.addToSet(parent._id);
      await Promise.all([parent.save(), child.save()]);
      await parent.populate('children', 'firstName lastName studentId className');
      res.json({ success: true, data: { parent: commonProfile(parent, 'parent') } });
    }));

    router.delete('/:id/children/:studentId', asyncRoute(async (req, res) => {
      const parent = await findRecord(kind, req.params.id);
      const child = await findChild(req.params.studentId);
      parent.children.pull(child._id);
      child.parents.pull(parent._id);
      await Promise.all([parent.save(), child.save()]);
      await parent.populate('children', 'firstName lastName studentId className');
      res.json({ success: true, data: { parent: commonProfile(parent, 'parent') } });
    }));
  }

  return router;
}

module.exports = { createPeopleRouter, httpError };
