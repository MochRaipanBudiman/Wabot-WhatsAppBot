#!/data/data/com.termux/files/usr/bin/bash
set -eu
export PREFIX=/data/data/com.termux/files/usr
export HOME=/data/data/com.termux/files/home
export PATH="$PREFIX/bin:$PATH"

mkdir -p "$HOME/.termux"
if ! grep -q '^allow-external-apps=true' "$HOME/.termux/termux.properties" 2>/dev/null; then
  echo 'allow-external-apps=true' >> "$HOME/.termux/termux.properties"
fi

/system/bin/am startservice --user 0 -n com.termux/com.termux.app.RunCommandService \
  -a com.termux.RUN_COMMAND \
  --es com.termux.RUN_COMMAND_PATH "$PREFIX/bin/bash" \
  --es com.termux.RUN_COMMAND_WORKDIR "$HOME" \
  --ez com.termux.RUN_COMMAND_BACKGROUND true \
  --es com.termux.RUN_COMMAND_STDIN 'echo RUN_COMMAND_OK > ~/runcmd-test.log' \
  --es com.termux.RUN_COMMAND_COMMAND_LABEL 'BotWA test'

sleep 4
cat "$HOME/runcmd-test.log" 2>/dev/null || echo 'log tidak dibuat'
cat "$HOME/.termux/termux.properties"
