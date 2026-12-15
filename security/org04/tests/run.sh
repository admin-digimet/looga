#!/bin/bash
set -eu
cd "$(dirname "$0")"
export LOCAL_S04=$(mktemp -d)
export PATH="${PG_BIN:?provide PG17 bin}:$PATH"
touch "$LOCAL_S04/lab-only"
mkdir "$LOCAL_S04/sock"
initdb -D "$LOCAL_S04/db" --locale=C -U postgres -E UTF8 -A trust >/dev/null
pg_ctl -D "$LOCAL_S04/db" -l "$LOCAL_S04/server.log" -o "-k $LOCAL_S04/sock -h ''" -w start >/dev/null
trap 'pg_ctl -D "$LOCAL_S04/db" -m immediate -w stop >/dev/null' EXIT
node postgres.cjs
