#!/data/data/com.termux/files/usr/bin/bash
# Pemeriksaan cepat kondisi Termux & bot.
cd "$(dirname "$0")/.."
. termux/env.sh

UI_PORT="$(env_val UI_PORT)"
UI_PORT="${UI_PORT:-3000}"
UI_PIN="$(env_val UI_PIN)"

echo "PREFIX      : ${PREFIX:-tidak ada}"
echo "Project     : $(pwd)"
echo "Node        : $(node -v 2>/dev/null || echo 'tidak ada')"
echo "npm         : $(npm -v 2>/dev/null || echo 'tidak ada')"
echo "Chromium    : $(command -v chromium 2>/dev/null || command -v chromium-browser 2>/dev/null || echo 'tidak ada')"
echo "CHROME_PATH : $(grep '^CHROME_PATH=' .env 2>/dev/null | cut -d= -f2- || true)"
echo "Auto start  : $(grep '^AUTO_START_BOT=' .env 2>/dev/null | cut -d= -f2- || true)"
echo "Modul npm   : $([ -d node_modules/whatsapp-web.js ] && echo ada || echo 'belum terinstall')"
echo
echo "Proses bot:"
ps -ef | grep '[s]rc/index.js' || echo "tidak ada"
echo
echo "Port ${UI_PORT}:"
if command -v curl >/dev/null 2>&1; then
  if [ -n "$UI_PIN" ]; then
    curl -s --max-time 2 -H "X-UI-Pin: $UI_PIN" "http://127.0.0.1:${UI_PORT}/api/status" || echo "dashboard belum jalan"
  else
    curl -s --max-time 2 "http://127.0.0.1:${UI_PORT}/api/status" || echo "dashboard belum jalan"
  fi
else
  echo "curl tidak tersedia"
fi
