#!/usr/bin/env bash
# Runs on the dev VM, sent there by .github/workflows/deploy-dev.yml.
# Swaps in a new standalone build, restarts the app in PM2, and puts the old build back if the new one fails.
#
# Usage: deploy-dev.sh <build.tar.gz>
set -euo pipefail

archive=$1
next_dir=${NEXT_DIR:-/root/agentdna-v2/dev/agentdna-dashboard/.next}
process=${PM2_PROCESS:-agentdna-dashboard-v2}
url=${APP_URL:-http://127.0.0.1:3744}
api_url=https://dashboard-dev.agentdna.io/api/dashboard/v1

live=$next_dir/standalone
incoming=$next_dir/standalone.incoming
previous=$next_dir/standalone.previous

trap 'rm -rf "$archive" "$incoming"' EXIT

# A non-interactive SSH session does not load nvm.
if ! command -v pm2 >/dev/null && [ -s "$HOME/.nvm/nvm.sh" ]; then
  . "$HOME/.nvm/nvm.sh"
fi
command -v pm2 >/dev/null || { echo "pm2 not found on the VM" >&2; exit 1; }
pm2 describe "$process" >/dev/null || { echo "PM2 has no process named $process" >&2; exit 1; }
[ -f "$live/server.js" ] || { echo "No running build at $live" >&2; exit 1; }

healthy() {
  for _ in $(seq 30); do
    if curl -fsS -m 5 -o /dev/null "$url/api/health" 2>/dev/null &&
      curl -fsS -m 5 -o /dev/null "$url/login" 2>/dev/null; then
      return 0
    fi
    sleep 1
  done
  return 1
}

rm -rf "$incoming"
mkdir "$incoming"
tar -xzf "$archive" -C "$incoming"
[ -f "$incoming/server.js" ] || { echo "The build has no server.js" >&2; exit 1; }

# Settings kept in .env files next to the running build are not in Git, so carry them over.
for file in "$live"/.env*; do
  if [ -f "$file" ]; then cp -p "$file" "$incoming/"; fi
done

# The app doesn't work without an API address. One set in PM2 wins over this file.
if ! grep -qsE '^(export )?AGENTDNA_API_URL=.' "$incoming"/.env*; then
  printf '\nAGENTDNA_API_URL=%s\n' "$api_url" >> "$incoming/.env"
fi

rm -rf "$previous"
mv "$live" "$previous"
mv "$incoming" "$live"

# Without --update-env, PM2 keeps the port and env vars the process already has.
if pm2 restart "$process" >/dev/null && healthy; then
  echo "Deployed: $process is healthy"
  exit 0
fi

echo "The new build is not healthy. Last log lines:" >&2
pm2 logs "$process" --nostream --lines 40 >&2 || true
rm -rf "$live"
mv "$previous" "$live"
pm2 restart "$process" >/dev/null || true
if healthy; then
  echo "Rolled back to the previous build" >&2
else
  echo "Rolled back, but the previous build is not healthy either" >&2
fi
exit 1
