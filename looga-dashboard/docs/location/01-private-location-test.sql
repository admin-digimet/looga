-- Applied to Test only. No UI activation. Atomic write API and adversarial tests required before release.
SET LOCAL lock_timeout='5s';
ALTER TABLE public.events ADD COLUMN is_location_secret boolean NOT NULL DEFAULT false;
ALTER TABLE public.events ADD CONSTRAINT events_secret_public_location_check CHECK (NOT is_location_secret OR (city IS NOT NULL AND location_name='Lieu tenu secret' AND location_address IS NULL AND location_url IS NULL AND latitude IS NULL AND longitude IS NULL));
CREATE TABLE public.event_private_locations (
 event_id uuid PRIMARY KEY REFERENCES public.events(id) ON DELETE CASCADE,
 location_name text NOT NULL CHECK (length(btrim(location_name)) BETWEEN 1 AND 500),
 location_address text,
 location_url text,
 latitude numeric,
 longitude numeric,
 CONSTRAINT private_location_coordinate_pair CHECK ((latitude IS NULL AND longitude IS NULL) OR (latitude IS NOT NULL AND longitude IS NOT NULL AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180))
);
ALTER TABLE public.event_private_locations ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON public.event_private_locations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.event_private_locations TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.event_private_locations TO service_role;
CREATE POLICY private_location_read ON public.event_private_locations FOR SELECT TO authenticated USING (
 (SELECT auth.uid()) IS NOT NULL AND
 COALESCE((SELECT auth.jwt())->>'is_anonymous','false') <> 'true' AND
 EXISTS (SELECT 1 FROM public.events e WHERE e.id=event_private_locations.event_id AND e.is_location_secret AND (
 EXISTS(SELECT 1 FROM public.organizers o WHERE o.id=e.organizer_id AND o.user_id=(SELECT auth.uid()))
 OR (e.status='published' AND EXISTS(SELECT 1 FROM public.tickets t WHERE t.event_id=e.id AND t.user_id=(SELECT auth.uid()) AND t.status IN ('valid','used')))
 ))
);
