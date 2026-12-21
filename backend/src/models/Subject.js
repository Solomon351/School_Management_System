const mongoose = require('mongoose');

const subjectSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 60,
    validate: {
      validator: (name) => /\p{L}/u.test(name),
      message: 'name must contain at least one letter.'
    }
  },
  nameKey: { type: String, required: true, select: false },
  status: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'active'
  }
}, {
  timestamps: true,
  toJSON: {
    transform(document, result) {
      delete result.nameKey;
      return result;
    }
  }
});

subjectSchema.pre('validate', function setNameKey() {
  if (typeof this.name === 'string') {
    const trimmedName = this.name.trim();
    this.name = trimmedName.toUpperCase();
    this.nameKey = trimmedName.toLowerCase().replace(/\s+/g, ' ');
  }
});

subjectSchema.index({ nameKey: 1 }, { name: 'subject_name_unique', unique: true });

module.exports = mongoose.models.Subject || mongoose.model('Subject', subjectSchema);
