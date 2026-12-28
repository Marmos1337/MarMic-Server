#!/bin/sh
# Downloads install.sh of the latest MarMic Server release and runs it with the
# same arguments:  sudo sh install.sh [--yes] [--verbose] [--database-mode MODE]
set -eu

URL="https://github.com/Marmos1337/MarMic-Server/releases/latest/download/install.sh"

tmp="$(mktemp "${TMPDIR:-/tmp}/marmic-install.XXXXXX")"
trap 'rm -f "$tmp"' EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

if ! curl --fail --show-error --location --proto '=https' --proto-redir '=https' \
  --retry 4 --connect-timeout 15 --max-time 600 --output "$tmp" "$URL" || [ ! -s "$tmp" ]; then
  echo "Не удалось скачать установщик MarMic Server. Проверьте интернет и повторите." >&2
  exit 1
fi

sh "$tmp" "$@"
