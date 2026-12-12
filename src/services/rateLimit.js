// Pembatas laju sederhana di memori proses bot. Tidak perlu persisten:
// setelah restart, jeda beberapa detik pertama tidak berbahaya.

const MAX_ENTRIES = 2000;
const PRUNE_AFTER_MS = 60 * 60 * 1000;

const commandHits = new Map(); // `${chatId}|${sender}` -> timestamp
const namedHits = new Map(); // `${name}|${chatId}|${sender}` -> timestamp
const autoReplyHits = new Map(); // `${chatId}|${sender}` -> timestamp

function prune(map, now) {
  if (map.size < MAX_ENTRIES) return;
  for (const [key, time] of map) {
    if (now - time > PRUNE_AFTER_MS) map.delete(key);
  }
}

function hit(map, key, windowMs, now) {
  prune(map, now);
  const last = map.get(key) || 0;
  if (last && now - last < windowMs) {
    return {
      allowed: false,
      waitSec: Math.max(1, Math.ceil((windowMs - (now - last)) / 1000)),
    };
  }
  map.set(key, now);
  return { allowed: true, waitSec: 0 };
}

function windowOf(seconds) {
  const value = Number(seconds);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.trunc(value) * 1000;
}

// Jeda umum antar perintah dari pengirim yang sama di chat yang sama.
function commandAllowed(chatId, sender, seconds, now = Date.now()) {
  const windowMs = windowOf(seconds);
  if (!windowMs) return { allowed: true, waitSec: 0 };
  return hit(commandHits, `${chatId}|${sender}`, windowMs, now);
}

// Jeda khusus satu perintah (mis. tagall atau perintah kustom berat).
function namedCooldown(name, chatId, sender, seconds, now = Date.now()) {
  const windowMs = windowOf(seconds);
  if (!windowMs) return { allowed: true, waitSec: 0 };
  return hit(namedHits, `${name}|${chatId}|${sender}`, windowMs, now);
}

// Jeda auto-reply per pengirim; nilainya dalam menit.
function autoReplyAllowed(chatId, sender, minutes, now = Date.now()) {
  const windowMs = windowOf(Number(minutes) * 60);
  if (!windowMs) return { allowed: true, waitSec: 0 };
  return hit(autoReplyHits, `${chatId}|${sender}`, windowMs, now);
}

function reset() {
  commandHits.clear();
  namedHits.clear();
  autoReplyHits.clear();
}

module.exports = {
  commandAllowed,
  namedCooldown,
  autoReplyAllowed,
  reset,
};
