const express = require('express');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const { changePassword, getMe, login, logout } = require('../controllers/auth');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();
const loginLimitResponse = {
  success: false,
  message: 'Too many attempts. Try again later.'
};
function handleLoginLimit(req, res) {
  const resetTime = req.rateLimit && req.rateLimit.resetTime;
  const retryAfter = resetTime instanceof Date
    ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
    : 15 * 60;
  res.set('Retry-After', String(retryAfter));
  return res.status(429).json(loginLimitResponse);
}
const requestWasSuccessful = (req, res) => res.statusCode < 400 || res.statusCode === 429;

// TEMPORARY: the memory store resets when the server restarts; use a database store before launch
const loginIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  skipSuccessfulRequests: true,
  requestWasSuccessful,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: handleLoginLimit
});
const loginIdentifierLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => {
    const identifier = req.body && (req.body.identifier || req.body.email || req.body.loginId);
    return typeof identifier === 'string' ? identifier.trim().toLowerCase() : '';
  },
  skipSuccessfulRequests: true,
  requestWasSuccessful,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: handleLoginLimit
});

router.get('/login', (req, res) => {
  res.set('Allow', 'POST');
  res.status(405).json({
    success: false,
    message: 'Login requires POST with a JSON body containing identifier and password.'
  });
});
router.post('/login', loginIpLimiter, loginIdentifierLimiter, login);

router.get('/me', authenticate, requireRole(...User.roles), getMe);
router.post('/change-password', authenticate, requireRole(...User.roles), changePassword);
router.post('/logout', authenticate, logout);

module.exports = router;
