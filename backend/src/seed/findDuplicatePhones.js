require('dotenv').config();

const mongoose = require('mongoose');
mongoose.set('autoIndex', false);
mongoose.set('autoCreate', false);

const Student = require('../models/Student');
const normalizePhone = require('../utils/normalizePhone');

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not configured.');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  try {
    const students = await Student.find({
      phoneNumber: { $type: 'string', $ne: '' }
    })
      .select('studentId firstName lastName phoneNumber')
      .lean();
    const groups = new Map();
    let invalidCount = 0;

    for (const student of students) {
      let phone;
      try {
        phone = normalizePhone(student.phoneNumber, 'Student phone');
      } catch (error) {
        if (error.status !== 400) throw error;
        invalidCount += 1;
        continue;
      }
      if (!phone) continue;
      if (!groups.has(phone)) groups.set(phone, []);
      groups.get(phone).push({
        studentId: student.studentId,
        name: `${student.firstName} ${student.lastName}`
      });
    }

    const duplicates = Array.from(groups.entries())
      .filter(([, records]) => records.length > 1)
      .map(([phone, records]) => ({
        phone: `${'*'.repeat(Math.max(0, phone.length - 3))}${phone.slice(-3)}`,
        students: records
      }));

    console.log(JSON.stringify(duplicates, null, 2));
    if (invalidCount) {
      console.warn(`${invalidCount} student phone value(s) were invalid and excluded.`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  if (error.message === 'MONGODB_URI is not configured.') {
    console.error(error.message);
  } else {
    console.error('Phone duplicate scan failed.');
  }
  process.exitCode = 1;
});
