#!/data/data/com.termux/files/usr/bin/bash
# Perbaiki kegagalan configure ffmpeg/pipewire/chromium di Termux.
set -u

export PREFIX=/data/data/com.termux/files/usr
export HOME=/data/data/com.termux/files/home
export PATH="$PREFIX/bin:$PATH"

LOG="$HOME/botwa-fix.log"
exec > >(tee -a "$LOG") 2>&1

echo "=== Mulai perbaikan $(date) ==="

echo "== Upgrade semua paket =="
pkg upgrade -y || echo "pkg upgrade gagal, lanjut..."

echo "== Konfigurasi ulang paket yang gagal =="
dpkg --configure -a || echo "dpkg configure masih ada error"

echo "== Cek chromium =="
command -v chromium || true
chromium --version 2>&1 || echo "chromium belum bisa jalan"

echo "== Cek node =="
node -v 2>&1 || true

echo "=== SELESAI ==="
