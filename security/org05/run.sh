#!/bin/bash
set -eu
here=$(cd "$(dirname "$0")" && pwd)
base="$here/../org04/tests"
tmp=$(mktemp -d)
export ORG04_TESTS="$base"
{ sed -n '1,/const user=await register(account),foreign=await register(other)/p' "$base/gotrue.cjs";cat "$here/lab.cjs";tail -1 "$base/gotrue.cjs"; } |sed 's/path.join(__dirname,f)/path.join(process.env.ORG04_TESTS,f)/' > "$tmp/gotrue.cjs"
cp "$base/run-auth.sh" "$tmp/"
bash "$tmp/run-auth.sh"
