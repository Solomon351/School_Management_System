const mongoose = require('mongoose');

const termSchema = new mongoose.Schema({
  name: { type: String, enum: ['First', 'Second', 'Third'], required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true }
}, { _id: false });

const sessionSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    match: /^\d{4}\/\d{4}$/,
    unique: true
  },
  terms: {
    type: [termSchema],
    required: true,
    validate: {
      validator(terms) {
        return terms.length === 3
          && terms.every((term, index) => term.name === ['First', 'Second', 'Third'][index]);
      },
      message: 'A session must contain First, Second, and Third terms in order.'
    }
  },
  isCurrent: { type: Boolean, default: false }
}, {
  timestamps: true
});

sessionSchema.index(
  { isCurrent: 1 },
  {
    name: 'one_current_session',
    unique: true,
    partialFilterExpression: { isCurrent: true }
  }
);

module.exports = mongoose.models.Session || mongoose.model('Session', sessionSchema);
