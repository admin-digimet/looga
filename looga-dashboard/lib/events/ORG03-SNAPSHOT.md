# Proposition SQL non exécutée — Lecture cohérente

Les lectures par UUID croissant évitent les décalages d’offset pour les ventes, catégories et contrôles. Le décompte exact restant et les identifiants détectent des variations et doublons. Participants conserve ses pages par offset et contrôle les décomptes et doublons lors du parcours complet. Une insertion avant le curseur, une annulation compensée par une vente ou une variation de stock entre requêtes peuvent encore passer inaperçues. Chaque export est une nouvelle lecture.

Pour un instantané par rapport, calculer toutes les agrégations dans une seule instruction SQL stable sous les politiques existantes. Exemple de noyau à compléter avant toute publication, sans exposition des lignes sources.

```sql
begin;
create function public.org03_summary(p_event uuid)
returns table(places numeric, gross numeric, controls bigint, capacity numeric)
language sql stable security invoker set search_path = ''
as $$
  with owned as (
    select e.id from public.events e join public.organizers o on o.id=e.organizer_id
    where e.id=p_event and o.user_id=auth.uid()
  ), sales as (
    select t.quantity,t.total_price from public.tickets t join owned e on e.id=t.event_id
    where t.status in ('valid','used')
  )
  select (select coalesce(sum(quantity::numeric),0) from sales),
         (select coalesce(sum(total_price::numeric),0) from sales),
         (select count(*) from public.ticket_scans s where s.event_id=e.id),
         (select coalesce(sum(stock_total::numeric),0) from public.ticket_types c
          where c.event_id=e.id and c.is_active)
  from owned e
$$;
revoke all on function public.org03_summary(uuid) from public, anon;
grant execute on function public.org03_summary(uuid) to authenticated;
commit;
```

Avant déploiement autorisé, ajouter dans la même instruction les contrôles d’intégrité, déduplications, séries, catégories et montants estimés avec les mêmes règles. Conserver le filtrage propriétaire et RLS. Tester sur Test les sessions anonymes, agents, deux propriétaires, mutations concurrentes, erreurs et parité des exports. Comparer en lecture parallèle, puis basculer par configuration. Pour revenir en arrière, rétablir le lecteur actuel et révoquer EXECUTE. Aucun instantané partagé entre deux requêtes distinctes.
