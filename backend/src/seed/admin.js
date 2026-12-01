const dotenv = require('dotenv');
dotenv.config();

const connectDB = require('../config/db');
const User = require('../models/User');
const { hashPassword } = require('../utils/passwords');

async function seedAdmin() {
  const name = process.env.SEED_ADMIN_NAME && process.env.SEED_ADMIN_NAME.trim();
  const loginId = process.env.SEED_ADMIN_LOGIN_ID && process.env.SEED_ADMIN_LOGIN_ID.trim();
  const normalizedLoginId = loginId ? loginId.toUpperCase() : '';
  const email = process.env.SEED_ADMIN_EMAIL && process.env.SEED_ADMIN_EMAIL.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (loginId && !/^[A-Za-z0-9._-]{3,30}$/.test(loginId)) {
    throw new Error('SEED_ADMIN_LOGIN_ID must be 3 to 30 characters and contain only letters, digits, dots, underscores, or hyphens.');
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('SEED_ADMIN_EMAIL must be a valid email address.');
  }
  await connectDB();

  let admin = email ? await User.findOne({ email }) : null;
  if (admin && admin.role !== 'admin') {
    throw new Error('SEED_ADMIN_EMAIL is already used by a non-admin account.');
  }
  if (!admin && !email) {
    admin = await User.findOne({ role: 'admin' });
  }

  if (!admin) {
    if (!name || !password) {
      throw new Error('Set SEED_ADMIN_NAME and SEED_ADMIN_PASSWORD to create the admin account.');
    }
    if (!normalizedLoginId && !email) {
      throw new Error('Set at least one of SEED_ADMIN_EMAIL or SEED_ADMIN_LOGIN_ID so the admin can sign in.');
    }
    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new Error('SEED_ADMIN_PASSWORD must be no more than 72 bytes.');
    }
    if (password.length < 8) {
      throw new Error('SEED_ADMIN_PASSWORD must be at least 8 characters long.');
    }
    if (normalizedLoginId && await User.exists({ loginId: normalizedLoginId })) {
      throw new Error('SEED_ADMIN_LOGIN_ID is already in use by another account.');
    }

    await User.create({
      name,
      ...(email ? { email } : {}),
      ...(normalizedLoginId ? { loginId: normalizedLoginId } : {}),
      passwordHash: await hashPassword(password),
      role: 'admin',
      mustChangePassword: true
    });
    console.log('created admin');
    return;
  }

  if (normalizedLoginId && admin.loginId !== normalizedLoginId) {
    const conflictingUser = await User.exists({
      loginId: normalizedLoginId,
      _id: { $ne: admin._id }
    });
    if (conflictingUser) {
      throw new Error('SEED_ADMIN_LOGIN_ID is already in use by another account.');
    }
    admin.loginId = normalizedLoginId;
    await admin.save();
    console.log('updated login ID');
    return;
  }

  console.log('nothing to change');
}

seedAdmin()
  .catch((error) => {
    console.error(`Admin seed failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    const mongoose = require('mongoose');
    await mongoose.disconnect();
  });
