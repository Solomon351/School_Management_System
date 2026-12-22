const mongoose = require('mongoose');

const classSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 30,
    validate: {
      validator: (name) => /\p{L}/u.test(name),
      message: 'name must contain at least one letter.'
    }
  },
  level: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 30,
    validate: {
      validator: (level) => /\p{L}/u.test(level),
      message: 'level must contain at least one letter.'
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

classSchema.pre('validate', function normalizeClass() {
  if (typeof this.name === 'string') {
    const trimmedName = this.name.trim();
    this.name = trimmedName.toUpperCase();
    this.nameKey = trimmedName.toLowerCase().replace(/\s+/g, ' ');
  }
  if (typeof this.level === 'string') {
    this.level = this.level.trim().toUpperCase();
  }
});

classSchema.index({ nameKey: 1 }, { name: 'class_name_unique', unique: true });

module.exports = mongoose.models.Class || mongoose.model('Class', classSchema);
