const mongoose = require('mongoose');

const teacherSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  staffId: {
    type: String,
    required: true,
    unique: true,
    immutable: true,
    trim: true
  },
  firstName: { type: String, required: true, trim: true, maxlength: 80 },
  lastName: { type: String, required: true, trim: true, maxlength: 80 },
  gender: { type: String, enum: ['Male', 'Female'], required: true },
  email: { type: String, trim: true, lowercase: true, maxlength: 254 },
  phoneNumber: { type: String, required: true, trim: true, maxlength: 20 },
  subjects: [{ type: String, trim: true, maxlength: 80 }],
  assignedClass: { type: String, required: true, trim: true, maxlength: 80 },
  formTeacherOf: { type: String, trim: true, maxlength: 80 },
  status: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'active'
  }
}, {
  timestamps: true
});

teacherSchema.index(
  { email: 1 },
  {
    name: 'teacher_email_unique_ci',
    unique: true,
    partialFilterExpression: { email: { $type: 'string', $gt: '' } },
    collation: { locale: 'en', strength: 2 }
  }
);
teacherSchema.index(
  { phoneNumber: 1 },
  {
    name: 'teacher_phone_unique_when_set',
    unique: true,
    partialFilterExpression: { phoneNumber: { $type: 'string', $gt: '' } }
  }
);

module.exports = mongoose.models.Teacher || mongoose.model('Teacher', teacherSchema);
