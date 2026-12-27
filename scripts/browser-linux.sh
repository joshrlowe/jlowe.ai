#!/usr/bin/env bash
# Only browser binaries run in Docker. Keep app credentials and source outside.
set -euo pipefail
version="$(node -p "require('@playwright/test/package.json').version")"
image="mcr.microsoft.com/playwright:v${version}-noble"
container="$(docker run --detach --rm --init --platform linux/amd64 --shm-size=1g \
  -p 127.0.0.1::3333 \
  -v "$PWD/node_modules/playwright:/pw/node_modules/playwright:ro" \
  -v "$PWD/node_modules/playwright-core:/pw/node_modules/playwright-core:ro" \
  "$image" node /pw/node_modules/playwright/cli.js run-server --host 0.0.0.0 --port 3333)"
trap 'docker stop -t 3 "$container" >/dev/null' EXIT
for attempt in {1..60}; do
  if docker logs "$container" 2>&1 | grep -q Listening; then
    export PW_LINUX_WS="ws://$(docker port "$container" 3333/tcp)/"
    export PLAYWRIGHT_USE_BUILD=1
    node scripts/sandbox.mjs browser "$@"
    exit 0
  fi
  sleep 1
done
docker logs "$container"
exit 1
