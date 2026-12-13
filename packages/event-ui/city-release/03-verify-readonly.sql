BEGIN READ ONLY;
SELECT column_name,data_type,is_nullable,column_default FROM information_schema.columns
WHERE table_schema='public' AND table_name='events' AND column_name='city';
SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
WHERE conrelid='public.events'::regclass AND conname='events_city_catalog_check';
SELECT city, count(*) FROM public.events GROUP BY city ORDER BY city NULLS LAST;
ROLLBACK;
