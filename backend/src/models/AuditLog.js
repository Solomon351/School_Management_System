const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  who: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  what: {
    type: String,
    required: true,
    trim: true
  },
  when: {
    type: Date,
    required: true,
    default: Date.now
  }
}, {
  timestamps: true
});

module.exports = mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);
