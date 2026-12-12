#!/data/data/com.termux/files/usr/bin/bash
# Pasang script boot dari ADB (run-as tidak mengisi HOME/PREFIX otomatis).
set -eu
export PREFIX=/data/data/com.termux/files/usr
export HOME=/data/data/com.termux/files/home
export PATH="$PREFIX/bin:$PATH"

cd "$HOME/BotWa"
bash termux/install-boot.sh

echo "=== Isi folder boot ==="
ls -la "$HOME/.termux/boot"

echo "=== Isi botwa.sh ==="
cat "$HOME/.termux/boot/botwa.sh"
