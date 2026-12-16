#!/bin/bash
# Disposable, local PG17 cluster only. Requires initdb, pg_ctl, pg, Node and Python 3.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
export ROOT=$(cd "$here/../.." && pwd)
lab=$(mktemp -d)
cd "$lab"
initdb -D db -U lab_root -A trust -E UTF8 --locale=C >/dev/null
pg_ctl -D db -l "$PWD/log" -o "-h '' -k $PWD" -w start >/dev/null
trap 'pg_ctl -D db -m fast -w stop >/dev/null' EXIT
python3 "$here/bundle.py" >acl.sql
cat "$here/08-staff-acl.sql" >>acl.sql
node "$here/lab.cjs"
