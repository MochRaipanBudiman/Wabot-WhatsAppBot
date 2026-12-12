#!/data/data/com.termux/files/usr/bin/bash
# Menyalin script boot ke ~/.termux/boot agar bot otomatis jalan setelah HP menyala.
set -eu

cd "$(dirname "$0")/.."
PROJECT_DIR="$(pwd)"

if [ ! -d "$HOME/.termux/boot" ]; then
  mkdir -p "$HOME/.termux/boot"
fi

awk -v dir="$PROJECT_DIR" '{
  idx = index($0, "__BOTWA_DIR__");
  if (idx > 0) $0 = substr($0, 1, idx - 1) dir substr($0, idx + 13);
  print
}' termux/boot.sh > "$HOME/.termux/boot/botwa.sh"
chmod +x "$HOME/.termux/boot/botwa.sh"
chmod +x termux/boot.sh termux/start.sh termux/setup.sh termux/diagnose.sh

echo "Boot script terpasang: $HOME/.termux/boot/botwa.sh (project: $PROJECT_DIR)"
echo "Pastikan aplikasi Termux:Boot sudah terpasang dari F-Droid dan diizinkan auto-start."
