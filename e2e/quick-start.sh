#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
npm run setup
npx playwright install --with-deps chromium firefox webkit
npm run test:smoke
