#!/bin/bash
set -eu
cd "$(dirname "$0")"
export LOCAL_S04=$(mktemp -d)
export PATH="${PG_BIN:?}:$PATH"
touch "$LOCAL_S04/lab-only"
mkdir "$LOCAL_S04/sock"
initdb -D "$LOCAL_S04/db" --locale=C -U postgres -E UTF8 -A trust >/dev/null
pg_ctl -D "$LOCAL_S04/db" -l "$LOCAL_S04/server.log" -o "-k $LOCAL_S04/sock -h ''" -w start >/dev/null
trap 'pg_ctl -D "$LOCAL_S04/db" -m immediate -w stop >/dev/null' EXIT
# Use only the ORG04 fixture setup, clients and concurrency helpers.
{ sed -n '1,44p;61,63p;73,75p;78,99p' ../org04/tests/postgres.cjs
cat lab.cjs
tail -2 ../org04/tests/postgres.cjs
} | sed "s|__dirname|process.cwd()+'/../org04/tests'|g" >"$LOCAL_S04/run.cjs"
cp ../org04/tests/restore.cjs "$LOCAL_S04/"
node "$LOCAL_S04/run.cjs"
