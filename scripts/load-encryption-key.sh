#!/bin/sh
# Source this, do not execute it: `. /app/scripts/load-encryption-key.sh [leader]`
# The API container is the leader and creates the key. The worker waits for that file.
if [ -n "${TOKEN_ENCRYPTION_KEY:-}" ]; then
  return 0 2>/dev/null || exit 0
fi
DIR="${DATA_DIR:-/data}"
FILE="$DIR/encryption.key"
mkdir -p "$DIR"
if [ ! -s "$FILE" ]; then
  if [ "${1:-}" = "leader" ]; then
    umask 077
    openssl rand -hex 32 > "$FILE.tmp"
    mv "$FILE.tmp" "$FILE"
  else
    i=0
    while [ ! -s "$FILE" ]; do
      i=$((i + 1))
      if [ "$i" -gt 50 ]; then
        echo "TOKEN_ENCRYPTION_KEY was not generated." >&2
        exit 1
      fi
      sleep 0.2
    done
  fi
fi
TOKEN_ENCRYPTION_KEY=$(cat "$FILE")
export TOKEN_ENCRYPTION_KEY
