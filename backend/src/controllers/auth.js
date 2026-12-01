const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { createAccessToken } = require('../utils/jwt');
const { hashPassword, validatePassword } = require('../utils/passwords');
const normalizePhone = require('../utils/normalizePhone');

const emailCollation = { locale: 'en', strength: 2 };

function createHttpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function publicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email || null,
    phone: user.phone || null,
    loginId: user.loginId,
    role: user.role,
    mustChangePassword: user.mustChangePassword
  };
}

function normalizeIdentifier(identifier) {
  const value = identifier.trim();
  const isPhoneIdentifier = /^[+\d\s\-()[\]]+$/.test(value) && /\d/.test(value);
  let phone = '';
  if (isPhoneIdentifier) {
    try {
      phone = normalizePhone(value, 'Login identifier');
    } catch (error) {
      if (error.status !== 400) throw error;
    }
  }
  return {
    email: value.toLowerCase(),
    loginId: value.toUpperCase(),
    phone,
    isPhoneIdentifier
  };
}

async function login(req, res, next) {
  try {
    const identifier = req.body && (req.body.identifier || req.body.email || req.body.loginId);
    const password = req.body && req.body.password;

    if (typeof identifier !== 'string' || !identifier.trim() || typeof password !== 'string' || !password) {
      throw createHttpError(400, 'ID, email, or phone and password are required.');
    }
    if (identifier.length > 254 || Buffer.byteLength(password, 'utf8') > 72) {
      throw createHttpError(400, 'Login details are not valid.');
    }

    const values = normalizeIdentifier(identifier);
    if (values.isPhoneIdentifier && !values.phone) {
      throw createHttpError(401, 'Invalid login details');
    }
    const matches = await User.find({
      status: 'active',
      $or: [
        {
          loginId: values.loginId,
          ...(values.isPhoneIdentifier ? { role: { $ne: 'student' } } : {})
        },
        ...(!values.isPhoneIdentifier
          ? [{ email: values.email, role: { $ne: 'student' } }]
          : []),
        ...(values.phone ? [{ phone: values.phone, role: { $ne: 'student' } }] : [])
      ]
    }).collation(emailCollation).select('+passwordHash');

    if (matches.length > 1) {
      console.warn('Login identifier matched more than one active user.');
      throw createHttpError(401, 'Invalid login details');
    }
    const user = matches[0];
    if (!user || !(await user.comparePassword(password))) {
      throw createHttpError(401, 'Invalid login details');
    }

    const token = createAccessToken(user);
    user.lastLoginAt = new Date();
    await user.save();

    res.json({
      success: true,
      data: {
        token,
        user: publicUser(user)
      }
    });
  } catch (error) {
    next(error);
  }
}

function getMe(req, res) {
  res.json({
    success: true,
    data: { user: publicUser(req.user) }
  });
}

async function changePassword(req, res, next) {
  try {
    const currentPassword = req.body && req.body.currentPassword;
    const newPassword = req.body && req.body.newPassword;

    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
      throw createHttpError(400, 'Current password and new password are required.');
    }
    if (Buffer.byteLength(currentPassword, 'utf8') > 72) {
      throw createHttpError(400, 'Current password is not valid.');
    }
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw createHttpError(401, 'Current password is incorrect.');
    }
    validatePassword(newPassword, {
      currentPassword,
      loginId: user.loginId,
      email: user.email
    });

    const updatedUser = await User.findOneAndUpdate(
      { _id: user._id, passwordHash: user.passwordHash },
      {
        $set: {
          passwordHash: await hashPassword(newPassword),
          mustChangePassword: false
        },
        $inc: { tokenVersion: 1 }
      },
      { new: true }
    );
    if (!updatedUser) {
      throw createHttpError(401, 'Current password is incorrect.');
    }

    res.json({
      success: true,
      data: {
        token: createAccessToken(updatedUser),
        user: {
          id: String(updatedUser._id),
          name: updatedUser.name,
          role: updatedUser.role,
          mustChangePassword: false
        }
      }
    });
  } catch (error) {
    next(error);
  }
}

async function logout(req, res, next) {
  try {
    await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
    res.json({ success: true, message: 'Signed out' });
  } catch (error) {
    next(error);
  }
}

module.exports = { changePassword, getMe, login, logout };
