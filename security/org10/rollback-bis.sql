-- Manual incident procedure. Never run automatically. Preserves all rows.
begin;
do $gate$
begin
  if current_setting('looga.org10.rollback',true) is distinct from 'suspend-bis-holds'
    then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(406017);
end $gate$;
update org10.runtime_settings set holds_enabled=false where singleton;
update org10.holds set state=case when expires_at<=clock_timestamp() then 'expired' else 'cancelled' end
  where state='active';
commit;
