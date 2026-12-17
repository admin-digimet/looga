#!/bin/bash
# Dedicated local GoTrue v2.177.0 binary and matching migrations only.
set -eu
umask 077
here=$(cd "$(dirname "$0")" && pwd)
export SOURCE_ROOT="$PWD"
export PATH="${PG_BIN:?PG17 binaries}:$PATH"
export LOCAL_AUTH_LAB=$(mktemp -d)
cd "$LOCAL_AUTH_LAB"
test -x "${GOTRUE_BIN:?provide absolute auth executable path}"
test -d "${AUTH_MIGRATIONS:?provide matching migrations}"
if curl -sS --max-time 1 http://127.0.0.1:59888/health >/dev/null 2>&1; then exit 1; fi
touch lab-only
mkdir sock
initdb -D "$PWD/db" -A trust -U lab_root --locale=C -E UTF8 >/dev/null
pg_ctl -D "$PWD/db" -l "$PWD/db.log" -o "-k $PWD/sock -h ''" -w start >/dev/null
finish(){
 if [ -n "${auth_pid:-}" ];then kill -TERM "$auth_pid" 2>/dev/null || true;wait "$auth_pid" || true;fi
 pg_ctl -D "$PWD/db" -m fast -w stop >/dev/null
 python3 -c "import shutil,os;shutil.rmtree(os.environ['LOCAL_AUTH_LAB'])"
}
trap finish EXIT
node -e "const c=new (require('pg').Client)({host:process.cwd()+'/sock',user:'lab_root',database:'postgres'});c.connect().then(()=>c.query('create role postgres login superuser;alter database postgres owner to postgres;create schema auth')).then(()=>c.end())"
export RF_EPHEMERAL_KEY="$(openssl rand -hex 32)"
env -i PATH="$PATH" GOTRUE_MFA_TOTP_ENROLL_ENABLED=true GOTRUE_MFA_TOTP_VERIFY_ENABLED=true GOTRUE_API_HOST=127.0.0.1 GOTRUE_API_PORT=59888 API_EXTERNAL_URL=http://127.0.0.1:59888 GOTRUE_SITE_URL=http://127.0.0.1:59889 GOTRUE_DB_DRIVER=postgres GOTRUE_DB_DATABASE_URL="postgres://lab_root@localhost/postgres?host=$PWD/sock&sslmode=disable&search_path=auth" GOTRUE_DB_NAMESPACE=auth GOTRUE_DB_MIGRATIONS_PATH="$AUTH_MIGRATIONS" GOTRUE_JWT_SECRET="$RF_EPHEMERAL_KEY" GOTRUE_JWT_EXP=3600 GOTRUE_JWT_AUD=authenticated GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated GOTRUE_EXTERNAL_EMAIL_ENABLED=true GOTRUE_MAILER_AUTOCONFIRM=true GOTRUE_PASSWORD_MIN_LENGTH=8 GOTRUE_DISABLE_SIGNUP=false GOTRUE_SECURITY_REFRESH_TOKEN_ROTATION_ENABLED=true "$GOTRUE_BIN" >auth.log 2>&1 &
auth_pid=$!
for i in {1..60}; do
 if curl -fsS http://127.0.0.1:59888/health 2>/dev/null | grep -q 'v2.177.0';then break;fi
 sleep .25
done
kill -0 "$auth_pid"
curl -fsS http://127.0.0.1:59888/health | grep -q 'v2.177.0'
node "$here/local.cjs"
