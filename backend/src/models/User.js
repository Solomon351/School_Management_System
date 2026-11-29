const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const roles = ['admin', 'teacher', 'parent', 'student'];

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 160
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    maxlength: 254,
    sparse: true,
    unique: true
  },
  phone: {
    type: String,
    trim: true,
    maxlength: 30,
    sparse: true,
    unique: true
  },
  loginId: {
    type: String,
    trim: true,
    uppercase: true,
    maxlength: 254,
    unique: true,
    sparse: true
  },
  tokenVersion: {
    type: Number,
    default: 0
  },
  passwordHash: {
    type: String,
    required: true,
    select: false
  },
  role: {
    type: String,
    enum: roles,
    required: true
  },
  mustChangePassword: {
    type: Boolean,
    default: true
  },
  status: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'active'
  },
  lastLoginAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

userSchema.index(
  { email: 1 },
  {
    name: 'user_email_unique_ci',
    unique: true,
    sparse: true,
    collation: { locale: 'en', strength: 2 }
  }
);

userSchema.methods.comparePassword = function comparePassword(password) {
  return bcrypt.compare(password, this.passwordHash);
};

userSchema.statics.roles = roles;

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
