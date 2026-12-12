const path = require('path');
require('dotenv').config({ quiet: true, path: path.join(__dirname, '..', '.env') });

function normalizePhone(value) {
  return String(value || '').replace(/\D/g, '');
}

module.exports = {
  prefix: process.env.BOT_PREFIX || '!',
  ownerNumber: normalizePhone(process.env.OWNER_NUMBER),
  groupOnly: process.env.GROUP_ONLY === 'true',
  allowedGroups: (process.env.ALLOWED_GROUPS || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean),
};
