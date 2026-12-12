#!/data/data/com.termux/files/usr/bin/bash
# Tombol shortcut Termux:Widget — menghentikan bot lewat dashboard.
set -eu

export PREFIX=/data/data/com.termux/files/usr
export HOME=/data/data/com.termux/files/home
export PATH="$PREFIX/bin:$PATH"

BOTWA_DIR="__BOTWA_DIR__"
if [ ! -d "$BOTWA_DIR" ]; then
  BOTWA_DIR="$HOME/BotWa"
fi
. "$BOTWA_DIR/termux/env.sh"

UI_PORT="$(env_val UI_PORT "$BOTWA_DIR/.env")"
UI_PORT="${UI_PORT:-3000}"
UI_PIN="$(env_val UI_PIN "$BOTWA_DIR/.env")"

CURL="$PREFIX/bin/curl"
CURL_ARGS=(-s --max-time 8 -X POST)
if [ -n "$UI_PIN" ]; then
  CURL_ARGS+=(-H "X-UI-Pin: $UI_PIN")
fi

RESP="$($CURL "${CURL_ARGS[@]}" "http://127.0.0.1:${UI_PORT}/api/bot/stop" 2>/dev/null || true)"

case "$RESP" in
  *'"stopped":true'*) echo "Bot dihentikan." ;;
  *'"stopped":false'*) echo "Bot memang sudah berhenti." ;;
  '') echo "Dashboard tidak berjalan — jalankan Start BotWA dulu." ;;
  *) echo "Respons: $RESP" ;;
esac
