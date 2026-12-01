const dotenv = require('dotenv');
dotenv.config();

const mongoose = require('mongoose');
mongoose.set('autoIndex', false);

const connectDB = require('../config/db');

function trimmedRegistrationNumber(value, studentId, field) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string') {
    throw new Error(`Student ${studentId} has a non-text ${field}; fix it before migrating.`);
  }
  return value.trim();
}

async function fixRegNo() {
  await connectDB();
  const students = mongoose.connection.collection('students');
  const records = await students.find({
    $or: [
      { regNo: { $exists: true } },
      { registrationNumber: { $exists: true } }
    ]
  }).toArray();

  const seen = new Map();
  const updates = [];
  for (const student of records) {
    const registrationNumber = trimmedRegistrationNumber(
      student.registrationNumber,
      student.studentId || student._id,
      'registrationNumber'
    ) || trimmedRegistrationNumber(student.regNo, student.studentId || student._id, 'regNo');

    if (registrationNumber) {
      const previousStudent = seen.get(registrationNumber);
      if (previousStudent) {
        throw new Error(`Registration number "${registrationNumber}" is present on multiple students (${previousStudent} and ${student.studentId || student._id}). Resolve the duplicate before migrating.`);
      }
      seen.set(registrationNumber, student.studentId || String(student._id));
    }

    updates.push({
      updateOne: {
        filter: { _id: student._id },
        update: registrationNumber
          ? { $set: { registrationNumber }, $unset: { regNo: '' } }
          : { $unset: { registrationNumber: '', regNo: '' } }
      }
    });
  }

  if (updates.length) await students.bulkWrite(updates);

  const indexes = await students.indexes();
  for (const index of indexes) {
    if (index.key && Object.prototype.hasOwnProperty.call(index.key, 'regNo')) {
      await students.dropIndex(index.name);
    }
    if (index.key
      && Object.prototype.hasOwnProperty.call(index.key, 'registrationNumber')
      && !(Object.keys(index.key).length === 1
        && index.key.registrationNumber === 1
        && index.unique === true
        && index.sparse === true)) {
      await students.dropIndex(index.name);
    }
  }
  await students.createIndex({ registrationNumber: 1 }, { unique: true, sparse: true });
  console.log(`Migrated registration numbers for ${updates.length} student(s).`);
}

fixRegNo()
  .catch((error) => {
    console.error(`Registration number migration failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
