"""Render a single SQL transaction body for Supabase Apply Migration."""
from pathlib import Path
here = Path(__file__).resolve().parent
security = here.parent
s09 = security / 'org04/s09'

def emit(path):
    sql = path.read_text()
    if path.name == '20261215085953.sql':
        assert sql.count('qkmfnrwqjmecpkgbjfjk-v4') == 5
        sql = sql.replace('qkmfnrwqjmecpkgbjfjk-v4', 'pqecuknwvwgdjjemfyjk-v4')
        sql = sql.replace('-- Test-only.', '-- Principal.')
        marker = 'grant usage,create on schema public,org04 to org04_review_owner;'
        # No external checkout or service-triggered expiry on Principal.
        acl = "elsif f.n in ('checkout_once','link_once','expire_verified') then execute format('grant execute on function %s to service_role',f.sig);"
        assert sql.count(acl) == 1
        sql = sql.replace(acl, '')
        assert sql.count(marker) == 1
        # Only the existing postgres cron job needs the verified expiry command.
        sql = sql.replace(marker,marker+'\ngrant execute on function public.expire_verified() to postgres;')
    print('--',path.relative_to(security))
    print(sql.replace('-- Test only, after','-- Principal, after').rstrip())
    print()

for name in ['01-preflight.sql','02-df07.sql']:
    emit(here / name)
for name in ['20261215085953.sql','20261215093501.sql','20261215094832.sql','verify.sql']:
    emit(s09 / name)
for name in ['01-foundations.sql','02-management.sql','03-activation.sql']:
    emit(security / 'org05/candidate' / name)
emit(security / 'org06/01-assignments.sql')
emit(here / '07-final.sql')
