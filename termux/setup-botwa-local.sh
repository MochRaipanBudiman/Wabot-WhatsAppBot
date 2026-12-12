#!/data/data/com.termux/files/usr/bin/bash
# Dijalankan lewat adb shell run-as com.termux.
set -eu

export PREFIX=/data/data/com.termux/files/usr
export HOME=/data/data/com.termux/files/home
export PATH="$PREFIX/bin:$PATH"

LOG="$HOME/botwa-setup.log"
exec > >(tee -a "$LOG") 2>&1

echo "=== Mulai setup Bot WA $(date) ==="
cd "$HOME"
mkdir -p BotWa
cd BotWa
unzip -o "$HOME/BotWa.zip"

bash termux/setup.sh

mkdir -p data
nohup bash termux/start.sh > data/termux-start.log 2>&1 &

echo "=== SELESAI ==="
echo "Buka http://127.0.0.1:3000/?mode=bot di browser HP."
