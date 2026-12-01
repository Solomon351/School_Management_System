function normalizePhone(value, label = 'Phone number') {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') {
    const error = new Error(`${label} must be a valid Nigerian phone number.`);
    error.status = 400;
    throw error;
  }

  if (!value.trim()) return '';
  const phone = value.replace(/[\s\-()[\]]/g, '');

  if (/^0\d{10}$/.test(phone)) return `+234${phone.slice(1)}`;
  if (/^\+234\d{10}$/.test(phone)) return phone;
  if (/^234\d{10}$/.test(phone)) return `+${phone}`;

  const error = new Error(
    `${label} must be 11 digits starting with 0, or +234/234 followed by 10 digits.`
  );
  error.status = 400;
  throw error;
}

module.exports = normalizePhone;
