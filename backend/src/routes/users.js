const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { authenticate, requireRole } = require('../middleware/auth');
const { generateTemporaryPassword, hashPassword } = require('../utils/passwords');

const router = express.Router();
router.use(authenticate, requireRole('admin'));

router.post('/:id/reset-password', async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('+passwordHash');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    let temporaryPassword;
    do {
      temporaryPassword = generateTemporaryPassword(10, {
        loginId: user.loginId,
        email: user.email
      });
    } while (await bcrypt.compare(temporaryPassword, user.passwordHash));
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          passwordHash: await hashPassword(temporaryPassword),
          mustChangePassword: true
        },
        $inc: { tokenVersion: 1 }
      }
    );
    await AuditLog.create({
      who: req.user._id,
      what: `Reset password for user ${user._id}`,
      when: new Date()
    });

    return res.json({
      success: true,
      data: { temporaryPassword }
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
