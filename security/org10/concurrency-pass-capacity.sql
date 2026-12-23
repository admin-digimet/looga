-- Test-only reduction below the concurrent commitments must be rejected.
do $$
declare r uuid:='__RUN__';
begin
  begin
    update public.events set org10_capacity=jsonb_set(org10_capacity,'{global}','1')
      where id=md5(r::text||':event')::uuid and title='ORG10 BIS '||r;
    if not found then raise exception 'Événement de recette absent'; end if;
    raise exception 'Capacité concurrente réduite';
  exception when check_violation then null; end;
end $$;
