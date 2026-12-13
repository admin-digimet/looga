-- CAT02.04 candidate only; apply only after explicit approval and test rehearsal.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public.events ADD COLUMN city text;
ALTER TABLE public.events ADD CONSTRAINT events_city_catalog_check
 CHECK (city IS NULL OR city IN ('Abidjan','Assinie','Grand-Bassam'));
COMMIT;
