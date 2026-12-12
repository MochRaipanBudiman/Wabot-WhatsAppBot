#!/data/data/com.termux/files/usr/bin/bash
# Lanjutkan setup dari ADB (PREFIX tidak otomatis terisi lewat run-as).
set -eu
export PREFIX=/data/data/com.termux/files/usr
export HOME=/data/data/com.termux/files/home
export PATH="$PREFIX/bin:$PATH"
export DEBIAN_FRONTEND=noninteractive

LOG="$HOME/botwa-resume.log"
exec > >(tee -a "$LOG") 2>&1

cd "$HOME/BotWa"
echo "=== Lanjut setup $(date) ==="
bash termux/setup.sh

echo "=== Cek hasil ==="
grep '^CHROME_PATH=' .env || true
grep '^AUTO_START_BOT=' .env || true
node -v
npm -v
chromium-browser --version 2>&1 || true

echo "=== SELESAI ==="
