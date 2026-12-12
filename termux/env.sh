#!/data/data/com.termux/files/usr/bin/bash
# Pembaca .env yang mengabaikan CR dan tanda kutip pembungkus (v1.0.3).
env_val() {
  key="$1"
  file="${2:-.env}"
  sed -n "s/^[[:space:]]*${key}[[:space:]]*=[[:space:]]*//p" "$file" 2>/dev/null \
    | tail -n 1 \
    | tr -d '\r' \
    | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//"
}
