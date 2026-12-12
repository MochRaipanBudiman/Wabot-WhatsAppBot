#!/data/data/com.termux/files/usr/bin/bash
# Tombol shortcut Termux:Widget — menyalakan dashboard + bot.
# Kalau bot sudah jalan, cukup buka dashboard; tidak membuat instance kedua.
set -eu

export PREFIX=/data/data/com.termux/files/usr
export HOME=/data/data/com.termux/files/home
export PATH="$PREFIX/bin:$PATH"
export TMPDIR="$PREFIX/tmp"

BOTWA_DIR="__BOTWA_DIR__"
if [ ! -d "$BOTWA_DIR/termux" ]; then
  BOTWA_DIR="$HOME/BotWa"
fi
cd "$BOTWA_DIR"
. termux/env.sh

if command -v termux-wake-lock >/dev/null 2>&1; then
  termux-wake-lock >/dev/null 2>&1 || true
fi

UI_PORT="$(env_val UI_PORT)"
UI_PORT="${UI_PORT:-3000}"
UI_PIN="$(env_val UI_PIN)"

CURL_ARGS=(-s --max-time 3)
if [ -n "$UI_PIN" ]; then
  CURL_ARGS+=(-H "X-UI-Pin: $UI_PIN")
fi

STATUS="$($PREFIX/bin/curl "${CURL_ARGS[@]}" "http://127.0.0.1:${UI_PORT}/api/status" 2>/dev/null || true)"
case "$STATUS" in
  *'"state"'*)
    echo "Bot sudah berjalan. Membuka dashboard..."
    /system/bin/am start -a android.intent.action.VIEW -d "http://127.0.0.1:${UI_PORT}/?mode=bot" >/dev/null 2>&1 || true
    exit 0
    ;;
esac

echo "Menjalankan BotWA..."
exec bash termux/start.sh
