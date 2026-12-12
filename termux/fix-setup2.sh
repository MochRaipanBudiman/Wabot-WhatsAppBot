#!/data/data/com.termux/files/usr/bin/bash
# Lanjutkan perbaikan tanpa prompt konfigurasi.
set -u

export PREFIX=/data/data/com.termux/files/usr
export HOME=/data/data/com.termux/files/home
export PATH="$PREFIX/bin:$PATH"
export DEBIAN_FRONTEND=noninteractive

LOG="$HOME/botwa-fix2.log"
exec > >(tee -a "$LOG") 2>&1

echo "=== Mulai perbaikan 2 $(date) ==="

echo "== Selesaikan paket yang menggantung =="
dpkg --configure --force-confold -a || echo "dpkg masih error"

echo "== Perbaiki dependensi =="
apt-get -o Dpkg::Options::="--force-confold" -f install -y || echo "apt -f install masih error"

echo "== Cek chromium =="
command -v chromium || true
chromium --version 2>&1 || echo "chromium belum bisa jalan"

echo "== Cek node =="
node -v 2>&1 || true

echo "=== SELESAI ==="
