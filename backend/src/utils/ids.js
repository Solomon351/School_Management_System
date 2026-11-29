const Counter = require('../models/Counter');
const { getIdFormat } = require('./settings');

async function nextId(type, now = new Date()) {
  const format = await getIdFormat(type);
  const year = String(now.getFullYear());
  const counterName = format.includeYear ? `${type}:${year}` : type;

  let counter;
  try {
    counter = await Counter.findOneAndUpdate(
      { name: counterName },
      { $inc: { value: 1 } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
    counter = await Counter.findOneAndUpdate(
      { name: counterName },
      { $inc: { value: 1 } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
  }

  const parts = [format.prefix];
  if (format.includeYear) parts.push(year);
  parts.push(String(counter.value).padStart(format.digits, '0'));
  return parts.join(format.separator);
}

module.exports = { nextId };
