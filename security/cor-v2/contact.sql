-- Private phone only. Reuse ACC01 authorization, optimistic revision and audit.
create function public.cor_v2_contact(p_actor uuid, p_session uuid, p_revision uuid, p_phone text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if p_phone is null and p_revision is null then
   perform public.acc01_personal(p_actor,p_session,'read','{}');
   return (select to_jsonb(contact_phone) from acc01.personal where actor=p_actor);
 end if;
 if p_phone is null or p_phone !~ '^\+[1-9][0-9]{7,14}$'
    or (p_phone like '+225%' and length(p_phone)<>14) then
   raise exception 'invalid phone';
 end if;
 result:=public.acc01_personal(p_actor,p_session,'save',jsonb_build_object('revision',p_revision));
 update acc01.personal set contact_phone=p_phone where actor=p_actor;
 if not found then raise exception 'missing profile'; end if;
 insert into acc01.activity(actor,action) values(p_actor,'phone');
 return result;
end$$;
revoke all on function public.cor_v2_contact(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.cor_v2_contact(uuid,uuid,uuid,text) to service_role;
