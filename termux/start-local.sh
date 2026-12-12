#!/data/data/com.termux/files/usr/bin/bash
# Menyalakan dashboard lewat ADB (run-as tidak mengisi PREFIX otomatis).
set -eu
export PREFIX=/data/data/com.termux/files/usr
export HOME=/data/data/com.termux/files/home
export PATH="$PREFIX/bin:$PATH"
export TMPDIR="$PREFIX/tmp"
mkdir -p "$TMPDIR" "$TMPDIR/.org.chromium.Chromium"

PROJECT_DIR="$HOME/BotWa"
cd "$PROJECT_DIR"
. termux/env.sh
mkdir -p data

# Hentikan hanya proses milik folder proyek ini (jangan membunuh node lain).
stop_project_process() {
  pattern="$1"
  for pid in $(pgrep -f "$pattern" 2>/dev/null || true); do
    [ "$pid" = "$$" ] && continue
    cwd="$(readlink "/proc/$pid/cwd" 2>/dev/null || true)"
    case "$cwd" in
      "$PROJECT_DIR"|"$PROJECT_DIR"/*) kill "$pid" 2>/dev/null || true ;;
    esac
  done
}
stop_project_process 'node server.js'
stop_project_process 'src/index.js'
sleep 1

setsid nohup bash termux/start.sh > data/termux-start.log 2>&1 < /dev/null &
disown || true
sleep 2
echo "Start script dijalankan."
