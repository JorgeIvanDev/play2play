#!/usr/bin/env bash
# Runs one CI command. If it fails, the end of its output goes on the pull request itself, so a
# person on a phone or an AI reviewer can see what broke without opening the logs.
set -uo pipefail

log=$(mktemp)
"$@" 2>&1 | tee "$log"
status=${PIPESTATUS[0]}

if [ "$status" -ne 0 ]; then
  text=$(sed 's/\x1b\[[0-9;]*m//g' "$log" | tail -n 45 | tail -c 3500)
  text=${text//'%'/'%25'}
  text=${text//$'\r'/'%0D'}
  text=${text//$'\n'/'%0A'}
  title="$* failed"
  title=${title//':'/'%3A'}
  echo "::error title=${title//','/'%2C'}::$text"
fi
exit "$status"
