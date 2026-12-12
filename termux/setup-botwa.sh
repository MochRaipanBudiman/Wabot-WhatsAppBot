#!/data/data/com.termux/files/usr/bin/bash
# Script sekali jalan di Termux: ambil project dari /sdcard/Download, install, lalu jalankan bot.
set -eu

LOG=/sdcard/Download/botwa-setup.log
exec > >(tee -a "$LOG") 2>&1

echo "=== Mulai setup Bot WA $(date) ==="
pkg install -y unzip

cd "$HOME"
mkdir -p BotWa
cd BotWa
unzip -o /sdcard/Download/BotWa.zip

bash termux/setup.sh

mkdir -p data
nohup bash termux/start.sh > data/termux-start.log 2>&1 &

echo "=== SELESAI ==="
echo "Buka http://127.0.0.1:3000/?mode=bot di browser HP."
