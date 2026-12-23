-- Test-only pass must conflict with A on the first day.
do $$
declare r uuid:='__RUN__';
begin
  begin
    perform org10.hold_core(md5(r::text||':b')::uuid,md5(r::text||':event')::uuid,
      jsonb_build_array(jsonb_build_object('id',md5(r::text||':pass')::uuid,'quantity',2)),null,md5(r::text||':hb')::uuid,true);
    raise exception 'Pass concurrent accepté';
  exception when check_violation then null; end;
end $$;
