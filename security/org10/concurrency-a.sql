-- Session A keeps the transaction open while B requests the same last seats.
do $$
declare r uuid:='__RUN__'; a uuid:=md5(r::text||':a')::uuid; sid uuid:=md5(r::text||':sa')::uuid;
  ev uuid:=md5(r::text||':event')::uuid; tt uuid:=md5(r::text||':type')::uuid;
begin
  perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','session_id',sid)::text,true);
  perform set_config('request.jwt.claim.sub',a::text,true);
  perform public.org10_start_hold(ev,jsonb_build_array(jsonb_build_object('id',tt,'quantity',2)),
    md5(r::text||':ha')::uuid,true);
  perform pg_sleep(5);
end $$;
