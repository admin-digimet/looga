#!/usr/bin/env bash
set -euo pipefail
export NODE_PATH="$PWD/node_modules"
build_dir="$(mktemp -d)"
export EVENT_TIME_BUILD="$build_dir/index.js"
node_modules/.bin/tsc --module commonjs --target es2022 --skipLibCheck --outDir "$build_dir" ../packages/event-time/*.ts
node --test tests/experience*.test.cjs tests/fusion.test.cjs tests/ux143.test.cjs \
  ../packages/event-ui/{catalog,nearby,recommendations,favorites-sync}.test.cjs \
  ../packages/event-time/{event-time,payment-attempt}.test.cjs
node --test tests/ux09-cv.test.cjs
