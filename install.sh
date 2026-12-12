#!/data/data/com.termux/files/usr/bin/bash
set -eu

cd "$(dirname "$0")"
. termux/env.sh

if [ -z "${PREFIX:-}" ] || [ ! -d "$PREFIX" ]; then
  echo "Script ini harus dijalankan dari dalam Termux."
  exit 1
fi

export HOME="${HOME:-/data/data/com.termux/files/home}"
export PATH="$PREFIX/bin:$PATH"
export TMPDIR="$PREFIX/tmp"
mkdir -p "$TMPDIR" data

echo "[1/3] Instalasi utama..."
bash termux/setup.sh

echo "[2/3] Boot script (opsional)..."
if bash termux/install-boot.sh >/dev/null 2>&1; then
  echo "Boot script terpasang."
else
  echo "Boot script dilewati (shortcut tetap bisa dipakai)."
fi

echo "[3/3] Plugin APK dan start..."
if [ -d apps ]; then
  if [ ! -w /sdcard/Download ]; then
    echo "Izinkan akses storage saat diminta..."
    termux-setup-storage >/dev/null 2>&1 || true
  fi
  mkdir -p /sdcard/Download/BotWa 2>/dev/null || true
  COPIED_COUNT=0
  FIRST_APK=""
  for apk in apps/*.apk; do
    [ -f "$apk" ] || continue
    base="$(basename "$apk")"
    case "$base" in
      *widget*) package=com.termux.widget ;;
      *boot*) package=com.termux.boot ;;
      *termux-app*) package=com.termux ;;
      *) continue ;;
    esac
    if /system/bin/pm path "$package" >/dev/null 2>&1; then
      continue
    fi
    cp "$apk" "/sdcard/Download/BotWa/$base" 2>/dev/null || true
    COPIED_COUNT=$((COPIED_COUNT + 1))
    if [ -z "$FIRST_APK" ]; then
      FIRST_APK="/sdcard/Download/BotWa/$base"
    fi
    echo "APK disiapkan di /sdcard/Download/BotWa/$base (untuk $package)"
  done

  if [ -n "$FIRST_APK" ]; then
    /system/bin/am start -a android.intent.action.VIEW \
      -d "file://$FIRST_APK" \
      -t application/vnd.android.package-archive >/dev/null 2>&1 || true
    if [ "$COPIED_COUNT" -gt 1 ]; then
      echo "Ada $COPIED_COUNT APK yang belum terpasang. Install semuanya dari folder Download/BotWa/ di File Manager bila installer berikutnya tidak muncul otomatis."
    else
      echo "Tap INSTALL bila muncul, atau pasang manual dari Download/BotWa/."
    fi
  fi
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
  *'"state"'*) echo "Dashboard sudah berjalan." ;;
  *)
    setsid nohup bash termux/start.sh > data/termux-start.log 2>&1 < /dev/null &
    sleep 5
    ;;
esac
/system/bin/am start -a android.intent.action.VIEW -d "http://127.0.0.1:${UI_PORT}/?mode=bot" >/dev/null 2>&1 || true

echo
echo "Selesai."
echo "Dashboard: http://127.0.0.1:${UI_PORT}/?mode=bot"
echo "Tombol: Start / Stop / Restart BotWA lewat Termux:Widget."
