// Jam tenang (quiet hours): jendela waktu WIB ketika bot berhenti membalas
// otomatis (auto-reply & AI). Broadcast terjadwal yang jatuh di dalam jendela
// ini ditunda oleh scheduler sampai jendela berakhir.

const DEFAULT_START = '22:00';
const DEFAULT_END = '07:00';

function normalizeTime(value, fallback) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(value || '').trim());
  return match ? `${match[1]}:${match[2]}` : fallback;
}

function toMinutes(value) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(value || '').trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

// Menerima pengaturan mentah (settings.json) maupun hasil config().
function config(source) {
  const src = source && typeof source === 'object' ? source : {};
  const enabled = src.quietHoursEnabled === true || src.enabled === true;
  return {
    enabled,
    start: normalizeTime(src.quietStart ?? src.start, DEFAULT_START),
    end: normalizeTime(src.quietEnd ?? src.end, DEFAULT_END),
  };
}

function jakartaMinutes(date = new Date()) {
  const text = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
  return toMinutes(text);
}

// Jendela yang melewati tengah malam (mis. 22:00–07:00) dianggap aktif pada
// kedua sisi tengah malam. Jam mulai = jam selesai berarti tidak ada jendela.
function isActive(source, date = new Date()) {
  const cfg = config(source);
  if (!cfg.enabled) return false;

  const start = toMinutes(cfg.start);
  const end = toMinutes(cfg.end);
  if (start === null || end === null || start === end) return false;

  const current = jakartaMinutes(date);
  if (current === null) return false;

  return start < end
    ? current >= start && current < end
    : current >= start || current < end;
}

module.exports = {
  DEFAULT_START,
  DEFAULT_END,
  normalizeTime,
  toMinutes,
  jakartaMinutes,
  config,
  isActive,
};
