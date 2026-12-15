-- Only the JWT-verifying PostgREST gateway may switch into a payment role.
-- No inheritance and no ADMIN option. No user-facing token issued by this migration.
grant looga_payment_caller,looga_inbox_executor to authenticator with inherit false,set true;
do $$declare t text;begin
 foreach t in array array['looga_payment_caller','looga_inbox_executor'] loop
 if not pg_has_role('authenticator',t,'SET') or pg_has_role('authenticator',t,'USAGE')
 or exists(select from pg_auth_members where roleid=t::regrole and member='authenticator'::regrole and admin_option)
 or exists(select from pg_roles r where rolname in ('anon','authenticated','service_role') and (pg_has_role(r.oid,t,'SET') or pg_has_role(r.oid,t,'USAGE')))
 then raise exception 'Unsafe payment delegation';end if;
 end loop;
end $$;
