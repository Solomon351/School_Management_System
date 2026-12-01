const Setting = require('../models/Setting');

const defaults = {
  student: { prefix: 'EDU', includeYear: true, digits: 4, separator: '/' },
  staff: { prefix: 'TCH', includeYear: false, digits: 4, separator: '-' }
};

async function getIdFormat(type) {
  const fallback = defaults[type];
  if (!fallback) throw new Error(`Unknown ID format type: ${type}`);

  const key = type === 'student' ? 'studentIdFormat' : 'staffIdFormat';
  const setting = await Setting.findOne({ key }).lean();
  const value = setting && setting.value && typeof setting.value === 'object'
    ? setting.value
    : {};

  return {
    prefix: typeof value.prefix === 'string' && value.prefix.trim()
      ? value.prefix.trim()
      : fallback.prefix,
    includeYear: typeof value.includeYear === 'boolean' ? value.includeYear : fallback.includeYear,
    digits: Number.isInteger(value.digits) && value.digits > 0 && value.digits <= 12
      ? value.digits
      : fallback.digits,
    separator: typeof value.separator === 'string' ? value.separator : fallback.separator
  };
}

module.exports = { getIdFormat };
