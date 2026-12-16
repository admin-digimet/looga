#!/usr/bin/env bash
# From repo root. Loopback only, synthetic client and no real API routes or .env.
set -eu
test -z "${VERCEL:-}${VERCEL_ENV:-}"
o=looga-dashboard
lab=$(mktemp -d /tmp/fin01-lab-XXXXXX)
trap 'test -z "${server:-}" || kill "$server" 2>/dev/null || true; if [[ $lab == /tmp/fin01-lab-?????? ]]; then python3 -c "import shutil,sys;shutil.rmtree(sys.argv[1])" "$lab"; fi' EXIT
mkdir -p "$lab/$o/app/"{payouts,simulation}
git checkout-index -f -z --prefix="$lab/" --stdin < <(git ls-files -z "$o"/{components,hooks,lib,app/globals.css,app/fonts.css,app/layout.tsx,package.json,package-lock.json,tsconfig.json,next.config.ts,postcss.config.mjs,scripts/prepare-organizer-fonts.cjs} packages)
ln -s "$(realpath "$o/node_modules")" "$lab/$o/node_modules"
sed 's@../../looga-dashboard/@../../@g' tests/fin01/WithdrawalLab.tsx >"$lab/$o/app/simulation/page.tsx"
sed -i '/^const nextConfig: NextConfig = {/a\  devIndicators:false,' "$lab/$o/next.config.ts"
cat >"$lab/$o"/app/payouts/page.tsx <<'LAB'
import Shell from '../../components/wallet/LiveWalletShell'
export default function Page(){return <Shell identity="test" org="org" active="overview"/>}
LAB
cat >"$lab/$o"/lib/supabase/client.ts <<'LAB'
export function createClient(){return {auth:{onAuthStateChange(fn:any){window.signOutLab=()=>fn('SIGNED_OUT',null);return {data:{subscription:{unsubscribe(){}}}}}}}}
LAB
(cd "$lab/$o"; node scripts/prepare-organizer-fonts.cjs; exec env NEXT_TELEMETRY_DISABLED=1 node node_modules/next/dist/bin/next dev --webpack -H 127.0.0.1 -p 3210) &
server=$!
for _ in {1..60};do
 kill -0 "$server"
 if curl -sf http://127.0.0.1:3210/payouts -o /dev/null;then break;fi
 sleep 1
done
kill -0 "$server"
node tests/fin01/browser.cjs
