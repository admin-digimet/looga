-- Run while A is sleeping. The request must wait and then be rejected.
do $$
declare r uuid:='__RUN__'; b uuid:=md5(r::text||':b')::uuid; sid uuid:=md5(r::text||':sb')::uuid;
  ev uuid:=md5(r::text||':event')::uuid; tt uuid:=md5(r::text||':type')::uuid;
begin
  perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated','session_id',sid)::text,true);
  perform set_config('request.jwt.claim.sub',b::text,true);
  begin
    perform public.org10_start_hold(ev,jsonb_build_array(jsonb_build_object('id',tt,'quantity',2)),
      md5(r::text||':hb')::uuid,true);
    raise exception 'Survente concurrente';
  exception when check_violation then null; end;
end $$;
