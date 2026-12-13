CREATE FUNCTION public.loc10_set_event_location(p_actor uuid,p_event uuid,p_expected timestamptz,p_secret boolean,p_city text,p_name text,p_address text,p_url text,p_lat numeric,p_lng numeric)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE e public.events%ROWTYPE;
BEGIN
 IF p_actor IS NULL OR p_expected IS NULL OR p_secret IS NULL OR p_city IS NULL OR p_city NOT IN ('Abidjan','Assinie','Grand-Bassam') OR p_name IS NULL OR length(btrim(p_name)) NOT BETWEEN 1 AND 500 OR length(coalesce(p_address,''))>1000 OR (p_url IS NOT NULL AND p_url NOT LIKE 'https://%') OR ((p_lat IS NULL) <> (p_lng IS NULL)) OR (p_lat IS NOT NULL AND NOT (p_lat BETWEEN -90 AND 90 AND p_lng BETWEEN -180 AND 180)) THEN RAISE EXCEPTION 'Invalid location' USING ERRCODE='22023'; END IF;
 SELECT ev.* INTO e FROM public.events ev JOIN public.organizers o ON o.id=ev.organizer_id WHERE ev.id=p_event AND o.user_id=p_actor FOR UPDATE OF ev;
 IF NOT FOUND THEN RAISE EXCEPTION 'Event inaccessible' USING ERRCODE='42501'; END IF;
 IF e.updated_at IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'Concurrent update' USING ERRCODE='40001'; END IF;
 -- A published public venue cannot become retroactively confidential.
 IF p_secret AND NOT e.is_location_secret AND e.status <> 'draft' THEN RAISE EXCEPTION 'Secret location requires a draft' USING ERRCODE='22023'; END IF;
 IF p_secret THEN
 INSERT INTO public.event_private_locations(event_id,location_name,location_address,location_url,latitude,longitude) VALUES(p_event,btrim(p_name),p_address,p_url,p_lat,p_lng)
 ON CONFLICT(event_id) DO UPDATE SET location_name=EXCLUDED.location_name,location_address=EXCLUDED.location_address,location_url=EXCLUDED.location_url,latitude=EXCLUDED.latitude,longitude=EXCLUDED.longitude;
 UPDATE public.events SET is_location_secret=true,city=p_city,location_name='Lieu tenu secret',location_address=NULL,location_url=NULL,latitude=NULL,longitude=NULL,updated_at=clock_timestamp() WHERE id=p_event;
 ELSE
 UPDATE public.events SET is_location_secret=false,city=p_city,location_name=btrim(p_name),location_address=p_address,location_url=p_url,latitude=p_lat,longitude=p_lng,updated_at=clock_timestamp() WHERE id=p_event;
 DELETE FROM public.event_private_locations WHERE event_id=p_event;
 END IF;
 RETURN p_event;
END $$;
REVOKE ALL ON FUNCTION public.loc10_set_event_location(uuid,uuid,timestamptz,boolean,text,text,text,text,numeric,numeric) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.loc10_set_event_location(uuid,uuid,timestamptz,boolean,text,text,text,text,numeric,numeric) TO service_role;
