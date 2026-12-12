#!/data/data/com.termux/files/usr/bin/bash
# Menyalakan dashboard + bot di Termux.
set -eu

cd "$(dirname "$0")/.."
. termux/env.sh

# Termux tidak punya /tmp; Chromium butuh direktori tmp yang bisa ditulis.
export TMPDIR="${PREFIX:-/data/data/com.termux/files/usr}/tmp"
mkdir -p "$TMPDIR" "$TMPDIR/.org.chromium.Chromium"

# Cegah Android mematikan Termux saat layar mati.
if command -v termux-wake-lock >/dev/null 2>&1; then
  termux-wake-lock >/dev/null 2>&1 || true
fi

UI_PORT_VALUE="3000"
CONFIGURED_PORT="$(env_val UI_PORT)"
case "$CONFIGURED_PORT" in
  ''|*[!0-9]*) ;;
  *) UI_PORT_VALUE="$CONFIGURED_PORT" ;;
esac

echo "Dashboard: http://127.0.0.1:$UI_PORT_VALUE"
echo "Tekan Ctrl+C untuk menghentikan."
exec node server.js
