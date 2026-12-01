const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const commonPasswords = new Set([
  'password',
  '12345678',
  'qwerty123',
  'password123',
  '11111111'
]);

function passwordError(message) {
  const error = new Error(message);
  error.name = 'PasswordValidationError';
  error.status = 400;
  return error;
}

function validatePassword(password, { currentPassword, loginId, email } = {}) {
  if (typeof password !== 'string') {
    throw passwordError('Password must be text.');
  }
  const characterCount = Array.from(password).length;
  if (characterCount < 8 || characterCount > 64) {
    throw passwordError('Password must be between 8 and 64 characters.');
  }
  if (!password.trim()) {
    throw passwordError('Password cannot consist only of spaces.');
  }
  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw passwordError('Password must be no more than 72 UTF-8 bytes.');
  }
  if (commonPasswords.has(password.trim().toLowerCase())) {
    throw passwordError('Choose a password that is not a commonly used password.');
  }
  if (currentPassword !== undefined && password === currentPassword) {
    throw passwordError('New password must be different from your current password.');
  }
  if (typeof loginId === 'string' && password.toLowerCase() === loginId.toLowerCase()) {
    throw passwordError('Password must not be the same as your login ID.');
  }
  if (typeof email === 'string' && password.toLowerCase() === email.toLowerCase()) {
    throw passwordError('Password must not be the same as your email address.');
  }
  return password;
}

function generateTemporaryPassword(length = 10, identity = {}) {
  let password = '';
  while (true) {
    password = '';
    for (let index = 0; index < length; index += 1) {
      password += alphabet[crypto.randomInt(alphabet.length)];
    }
    try {
      return validatePassword(password, identity);
    } catch (error) {
      if (error.name !== 'PasswordValidationError') throw error;
    }
  }
}

function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

module.exports = { generateTemporaryPassword, hashPassword, validatePassword };
