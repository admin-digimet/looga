-- Run only after schema migration and review of preview counts.
-- Only a standalone terminal address component (before optional country) is accepted.
BEGIN;
SET LOCAL lock_timeout = '5s';
WITH normalized AS (
 SELECT id, regexp_replace(lower(translate(btrim(location_address), 'ÉÈÊËéèêëÔôÎî’‘', 'eeeeeeeeooii''''')), '[[:space:]]+', ' ', 'g') AS addr
 FROM public.events WHERE city IS NULL AND location_address IS NOT NULL
), candidates AS (
 SELECT id, CASE
 WHEN addr ~ '(^|, *)abidjan *(, *cote d''ivoire *)?$' THEN 'Abidjan'
 WHEN addr ~ '(^|, *)assinie *(, *cote d''ivoire *)?$' THEN 'Assinie'
 WHEN addr ~ '(^|, *)grand[- ]bassam *(, *cote d''ivoire *)?$' THEN 'Grand-Bassam'
 END AS city FROM normalized
)
UPDATE public.events e SET city=c.city FROM candidates c
WHERE e.id=c.id AND e.city IS NULL AND c.city IS NOT NULL;
COMMIT;
