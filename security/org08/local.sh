#!/bin/bash
set -eu
cd "$(dirname "$0")"
export PGHOST=$(mktemp -d /dev/shm/o8pg-XXXXXXXX)
export PGUSER=postgres
export PATH="${PG_BIN:?local PostgreSQL required}:$PATH"
initdb -D "$PGHOST/db" --locale=C -U postgres -E UTF8 -A trust >/dev/null
pg_ctl -D "$PGHOST/db" -l "$PGHOST/log" -o "-k $PGHOST -h '' -c wal_level=logical" -w start >/dev/null
trap 'pg_ctl -D "$PGHOST/db" -m fast -w stop >/dev/null && node -e "const p=process.env.PGHOST;if(/^[/]dev[/]shm[/]o8pg-[A-Za-z0-9]{8}$/.test(p))require(\"fs\").rmSync(p,{recursive:true})"' EXIT
node test.cjs
