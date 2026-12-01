const mongoose = require('mongoose');

const parentSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  firstName: { type: String, required: true, trim: true, maxlength: 80 },
  lastName: { type: String, required: true, trim: true, maxlength: 80 },
  relationship: { type: String, required: true, trim: true, maxlength: 40 },
  phoneNumber: { type: String, trim: true, maxlength: 20 },
  email: { type: String, trim: true, lowercase: true, maxlength: 254 },
  stateOfOrigin: { type: String, required: true, trim: true, maxlength: 80 },
  localGovernment: { type: String, required: true, trim: true, maxlength: 100 },
  address: { type: String, trim: true, maxlength: 300 },
  children: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Student' }],
  status: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'active'
  }
}, {
  timestamps: true
});

parentSchema.index(
  { email: 1 },
  {
    name: 'parent_email_unique_ci',
    unique: true,
    partialFilterExpression: { email: { $type: 'string', $gt: '' } },
    collation: { locale: 'en', strength: 2 }
  }
);
parentSchema.index(
  { phoneNumber: 1 },
  {
    name: 'parent_phone_unique_when_set',
    unique: true,
    partialFilterExpression: { phoneNumber: { $type: 'string', $gt: '' } }
  }
);

module.exports = mongoose.models.Parent || mongoose.model('Parent', parentSchema);
