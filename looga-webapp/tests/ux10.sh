#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export UX_CAPTURES="${UX_CAPTURES:-$(mktemp -d)}"
echo "$UX_CAPTURES"
node --test tests/ux10.test.mjs
if [[ "$(curl --silent --output /dev/null --write-out '%{http_code}' --max-time 8 http://127.0.0.1:3146/)" != 200 ]]; then
  echo "Serveur local de recette requis sur 127.0.0.1:3146" >&2
  exit 1
fi
python3 -Bu tests/ux10-browser.py "$@"
if [[ $# -eq 0 ]]; then
  python3 -Bu tests/ux10-filters.py
  python3 -Bu tests/ux10-focus.py
  python3 -Bu tests/ux10-contrast.py
  python3 -Bu tests/ux10-content.py
  python3 -Bu tests/ux10-guest.py
  python3 -Bu tests/ux10-journeys.py
fi
