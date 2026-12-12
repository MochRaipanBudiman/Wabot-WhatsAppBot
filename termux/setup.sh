#!/data/data/com.termux/files/usr/bin/bash
# Instalasi dependensi bot di Android lewat Termux.
# Jalankan dari folder project: bash termux/setup.sh
set -eu

cd "$(dirname "$0")/.."

if [ -z "${PREFIX:-}" ] || [ ! -d "$PREFIX" ]; then
  echo "Script ini hanya untuk Termux."
  exit 1
fi

echo "== Mengupdate paket Termux =="
pkg update -y

echo "== Memasang Node.js, git, dan Chromium =="
pkg install -y nodejs git unzip
if ! command -v chromium >/dev/null 2>&1 && ! command -v chromium-browser >/dev/null 2>&1; then
  pkg install -y x11-repo tur-repo >/dev/null 2>&1 || true
  pkg update -y
  export DEBIAN_FRONTEND=noninteractive
  pkg install -y chromium
fi

CHROME_BIN="$(command -v chromium || command -v chromium-browser || true)"
if [ -z "$CHROME_BIN" ]; then
  echo "ERROR: Chromium gagal ditemukan setelah instalasi. Coba jalankan: pkg install -y chromium"
  exit 1
fi
echo "Chromium: $CHROME_BIN"

echo "== Memasang tmux untuk boot =="
pkg install -y tmux
node -v
npm -v

echo "== Menginstall dependensi npm =="
export PUPPETEER_SKIP_DOWNLOAD=1
npm install --omit=dev

echo "== Memasang shortcut Termux:Widget =="
bash termux/install-shortcuts.sh

if [ ! -f .env ]; then
  if [ -f .env.phone ]; then
    cp .env.phone .env
  else
    cp .env.example .env
  fi
fi

set_env() {
  key="$1"
  value="$2"
  tmp_env=".env.tmp.$$"
  awk -v k="$key" -v v="$value" '
    BEGIN { updated = 0 }
    index($0, k "=") == 1 {
      print k "=" v
      updated = 1
      next
    }
    { print }
    END {
      if (!updated) print k "=" v
    }
  ' .env > "$tmp_env" && mv "$tmp_env" .env
}

set_env CHROME_PATH "$CHROME_BIN"
# Hormati pilihan AUTO_START_BOT yang sudah diatur pengguna lewat dashboard.
if ! grep -q '^AUTO_START_BOT=' .env; then
  set_env AUTO_START_BOT true
fi

echo
echo "== Selesai =="
echo "Jalankan: bash termux/start.sh"
echo "Lalu buka http://127.0.0.1:3000/?mode=bot di browser HP."
