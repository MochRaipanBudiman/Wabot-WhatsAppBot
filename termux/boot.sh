#!/data/data/com.termux/files/usr/bin/bash
# Dipanggil oleh Termux:Boot saat HP menyala.
set -eu

PROJECT="__BOTWA_DIR__"
if [ ! -d "$PROJECT/termux" ]; then
  PROJECT="$HOME/BotWa"
fi

if [ -d "$PROJECT/termux" ]; then
  cd "$PROJECT"
else
  cd "$(dirname "$0")/.."
  PROJECT="$(pwd)"
fi

if command -v termux-wake-lock >/dev/null 2>&1; then
  termux-wake-lock >/dev/null 2>&1 || true
fi

# ROM Vivo mematikan proses turunan Termux:Boot saat receiver selesai.
# Menyalakan Activity Termux membuat prosesnya tetap foreground saat dashboard start.
am start -n com.termux/.app.TermuxActivity >/dev/null 2>&1 || true
sleep 2

mkdir -p data

# Jalankan di sesi tmux detached supaya tidak ikut mati saat receiver Termux:Boot selesai.
if command -v tmux >/dev/null 2>&1; then
  tmux kill-session -t botwa 2>/dev/null || true
  # Path tidak disisipkan ke string perintah agar tanda kutip di path tidak bisa memecah shell.
  tmux new-session -d -s botwa -c "$PROJECT" 2>/dev/null || tmux new-session -d -s botwa
  tmux send-keys -t botwa 'bash termux/start.sh > data/termux-boot.log 2>&1' C-m
elif command -v setsid >/dev/null 2>&1; then
  setsid nohup bash termux/start.sh > data/termux-boot.log 2>&1 < /dev/null &
else
  nohup bash termux/start.sh > data/termux-boot.log 2>&1 < /dev/null &
fi
