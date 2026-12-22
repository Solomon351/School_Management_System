const mongoose = require('mongoose');

const classSubjectSchema = new mongoose.Schema({
  class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
  status: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'active'
  }
}, {
  timestamps: true
});

classSubjectSchema.index(
  { class: 1, subject: 1 },
  { name: 'class_subject_unique', unique: true }
);

module.exports = mongoose.models.ClassSubject
  || mongoose.model('ClassSubject', classSubjectSchema);
