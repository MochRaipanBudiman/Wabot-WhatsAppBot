const config = require('../config');

function normalizeDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

async function nama(id) {
  const client = require('../client');
  try {
    const contact = await client.getContactById(id);
    return contact.pushname || contact.name || contact.shortName || contact.number || String(id).split('@')[0];
  } catch (_) {
    return String(id || '').split('@')[0];
  }
}

async function getSenderName(msg) {
  const rawId = msg.author || msg.from || '';
  try {
    if (typeof msg.getContact === 'function') {
      const contact = await msg.getContact();
      if (contact) {
        return contact.pushname || contact.name || contact.shortName || contact.number || rawId.split('@')[0];
      }
    }
  } catch (_) {}
  return nama(rawId);
}

async function resolveSenderIdentity(msg) {
  const rawId = msg.author || msg.from || '';
  const jids = new Set();
  const phones = new Set();

  if (rawId) {
    jids.add(rawId);
    if (rawId.endsWith('@c.us')) phones.add(normalizeDigits(rawId.split('@')[0]));
  }

  try {
    if (typeof msg.getContact === 'function') {
      const contact = await msg.getContact();
      if (contact) {
        if (contact.id && contact.id._serialized) jids.add(contact.id._serialized);
        const num = normalizeDigits(contact.number);
        if (num) {
          phones.add(num);
          jids.add(`${num}@c.us`);
        }
      }
    }
  } catch (_) {}

  try {
    const client = require('../client');
    if (rawId && typeof client.getContactLidAndPhone === 'function') {
      const mapped = await client.getContactLidAndPhone([rawId]);
      if (Array.isArray(mapped)) {
        for (const entry of mapped) {
          if (!entry) continue;
          if (entry.lid) jids.add(entry.lid);
          if (entry.pn) {
            jids.add(entry.pn);
            const num = normalizeDigits(String(entry.pn).split('@')[0]);
            if (num) phones.add(num);
          }
        }
      }
    }
  } catch (_) {}

  return { jids, phones };
}

async function isOwner(msg) {
  if (!config.ownerNumber) return false;
  const { phones } = await resolveSenderIdentity(msg);
  return phones.has(config.ownerNumber);
}

async function isGroupAdmin(msg, chat) {
  const participants = Array.isArray(chat?.participants) ? chat.participants : [];
  if (!participants.length) return false;
  const { jids, phones } = await resolveSenderIdentity(msg);

  const match = participants.find((p) => {
    const pid = p?.id?._serialized;
    if (pid && jids.has(pid)) return true;
    const server = p?.id?.server || (pid ? pid.split('@')[1] : '');
    const user = p?.id?.user || (pid ? pid.split('@')[0] : '');
    if (server === 'c.us' && user && phones.has(normalizeDigits(user))) return true;
    return false;
  });

  return Boolean(match && (match.isAdmin || match.isSuperAdmin));
}

async function isAdminOrOwner(msg, chat) {
  if (await isOwner(msg)) return true;
  return isGroupAdmin(msg, chat);
}

module.exports = {
  nama,
  getSenderName,
  resolveSenderIdentity,
  isOwner,
  isGroupAdmin,
  isAdminOrOwner,
};
