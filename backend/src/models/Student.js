const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  studentId: {
    type: String,
    required: true,
    unique: true,
    immutable: true,
    trim: true
  },
  registrationNumber: {
    type: String,
    trim: true,
    maxlength: 80,
    sparse: true,
    unique: true
  },
  firstName: { type: String, required: true, trim: true, maxlength: 80 },
  lastName: { type: String, required: true, trim: true, maxlength: 80 },
  gender: { type: String, enum: ['Male', 'Female'], required: true },
  dateOfBirth: { type: Date, required: true },
  className: { type: String, required: true, trim: true, maxlength: 80 },
  classId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Class',
    default: null
  },
  email: { type: String, trim: true, lowercase: true, maxlength: 254 },
  phoneNumber: { type: String, trim: true, maxlength: 20 },
  stateOfOrigin: { type: String, required: true, trim: true, maxlength: 80 },
  localGovernment: { type: String, required: true, trim: true, maxlength: 100 },
  parentName: { type: String, required: true, trim: true, maxlength: 160 },
  parentPhone: { type: String, required: true, trim: true, maxlength: 20 },
  parents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Parent' }],
  status: {
    type: String,
    enum: ['active', 'inactive', 'promoted', 'repeated', 'graduated', 'transferred', 'withdrawn'],
    default: 'active'
  }
}, {
  timestamps: true
});

studentSchema.index(
  { phoneNumber: 1 },
  {
    name: 'student_phone_unique_when_set',
    unique: true,
    partialFilterExpression: { phoneNumber: { $type: 'string', $gt: '' } }
  }
);

studentSchema.index(
  { email: 1 },
  {
    name: 'student_email_unique_when_set',
    unique: true,
    partialFilterExpression: { email: { $type: 'string', $gt: '' } },
    collation: { locale: 'en', strength: 2 }
  }
);

module.exports = mongoose.models.Student || mongoose.model('Student', studentSchema);
