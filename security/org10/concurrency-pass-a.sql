-- Test-only prepared rights. Hold two day tickets while B and C wait.
do $$
declare r uuid:='__RUN__';
begin
  perform org10.hold_core(md5(r::text||':a')::uuid,md5(r::text||':event')::uuid,
    jsonb_build_array(jsonb_build_object('id',md5(r::text||':day')::uuid,'quantity',2)),null,md5(r::text||':ha')::uuid,true);
  perform pg_sleep(5);
end $$;
