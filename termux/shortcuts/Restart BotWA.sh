#!/data/data/com.termux/files/usr/bin/bash
# Tombol shortcut Termux:Widget — merestart bot lewat dashboard.
# Kalau dashboard ikut mati, jalankan shortcut Start BotWA.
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
CURL_ARGS=(-s --max-time 15 -X POST)
if [ -n "$UI_PIN" ]; then
  CURL_ARGS+=(-H "X-UI-Pin: $UI_PIN")
fi

RESP="$($CURL "${CURL_ARGS[@]}" "http://127.0.0.1:${UI_PORT}/api/bot/restart" 2>/dev/null || true)"

case "$RESP" in
  *'"started":true'*) echo "Bot direstart." ;;
  '')
    echo "Dashboard tidak berjalan. Menyalakan ulang..."
    exec bash "$HOME/.shortcuts/Start BotWA.sh"
    ;;
  *) echo "Respons: $RESP" ;;
esac
