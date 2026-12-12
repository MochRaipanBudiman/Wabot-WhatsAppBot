#!/data/data/com.termux/files/usr/bin/bash
# Pasang shortcut Start/Stop/Restart untuk Termux:Widget.
set -eu

cd "$(dirname "$0")/.."
PROJECT_DIR="$(pwd)"

export PREFIX="${PREFIX:-/data/data/com.termux/files/usr}"
export HOME="${HOME:-/data/data/com.termux/files/home}"

mkdir -p "$HOME/.shortcuts/tasks" "$HOME/.shortcuts/icons" "$HOME/.termux/widget/dynamic_shortcuts"

for script in termux/shortcuts/*.sh; do
  [ -f "$script" ] || continue
  name="$(basename "$script")"
  awk -v dir="$PROJECT_DIR" '{
    idx = index($0, "__BOTWA_DIR__");
    if (idx > 0) $0 = substr($0, 1, idx - 1) dir substr($0, idx + 13);
    print
  }' "$script" > "$HOME/.shortcuts/$name"
  cp "$HOME/.shortcuts/$name" "$HOME/.termux/widget/dynamic_shortcuts/$name"
  chmod 700 "$HOME/.shortcuts/$name" "$HOME/.termux/widget/dynamic_shortcuts/$name"
done

chmod 700 -R "$HOME/.shortcuts" "$HOME/.termux/widget/dynamic_shortcuts"
echo "Shortcut terpasang ($PROJECT_DIR): $(ls -1 "$HOME/.shortcuts" | tr '\n' ' ')"
