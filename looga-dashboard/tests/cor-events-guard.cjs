// Same strategy as org04-guard. Require every approved COR hunk exactly once.
// The historical tests still compare every reconstructed byte with the original Git version.
const assert=require('node:assert/strict')
const changes={
  "app/(dashboard)/events/page.tsx": [
    [
      "import {CATEGORY_GROUPS,categoryKeys,categoryValue} from '../../../../packages/event-ui/category-catalog'\n",
      ""
    ],
    [
      "import { stockMetrics, eventStart, realLifecycle } from '@/lib/events/real-list'\n",
      "import { stockMetrics, eventStart, choosePriority, realLifecycle } from '@/lib/events/real-list'\n"
    ],
    [
      " const category=categoryValue(params.category)\n const sort=params.sort==='oldest'?'oldest':'recent'\n",
      " const category=(typeof params.category==='string'?params.category:'').replace(/[^a-z_]/g,'').slice(0,40)\n"
    ],
    [
      " const price=params.price==='free'||params.price==='paid'?params.price:'all'\n\n",
      " const price=params.price==='free'||params.price==='paid'?params.price:'all'\n const sort=params.sort==='recent'?'recent':'recommended'\n"
    ],
    [
      " const href=(s=status,p=1)=>{const v=new URLSearchParams();if(s!=='all')v.set('status',s);if(q)v.set('q',q);if(category)v.set('category',category);if(price!=='all')v.set('price',price);if(sort!=='recent')v.set('sort',sort);if(p>1)v.set('page',String(p));return '/events'+(v.size?'?'+v.toString():'')}\n",
      " const href=(s=status,p=1)=>{const v=new URLSearchParams();if(s!=='all')v.set('status',s);if(q)v.set('q',q);if(category)v.set('category',category);if(price!=='all')v.set('price',price);if(sort!=='recommended')v.set('sort',sort);if(p>1)v.set('page',String(p));return '/events'+(v.size?'?'+v.toString():'')}\n"
    ],
    [
      " if(category)query=query.in('category',categoryKeys(category))\n",
      " if(category)query=query.eq('category',category)\n"
    ],
    [
      " const {data,error,count}=await query.order('start_at',{ascending:sort==='oldest',nullsFirst:false}).order('event_date',{ascending:sort==='oldest'}).order('event_time',{ascending:sort==='oldest'}).order('id').range((requested-1)*PAGE_SIZE,requested*PAGE_SIZE-1)\n",
      " const {data,error,count}=await query.order('event_date',{ascending:sort==='recommended'}).order('event_time',{ascending:sort==='recommended'}).order('id').range((requested-1)*PAGE_SIZE,requested*PAGE_SIZE-1)\n"
    ],
    [
      " if(!error&&requested>pages)redirect(href(status,pages))\n",
      " if(!error&&requested>pages)redirect(href(status,pages))\n const priority=sort==='recommended'&&requested===1?choosePriority(events,now):null\n const others=events.filter(e=>e.id!==priority?.id)\n"
    ],
    [
      "  <form className=\"real-filters\" action=\"/events\"><input type=\"hidden\" name=\"status\" value={status}/><input aria-label=\"Rechercher un événement\" name=\"q\" defaultValue={q} placeholder=\"Rechercher un événement\"/><select aria-label=\"Catégorie\" name=\"category\" defaultValue={category}><option value=\"\">Toutes catégories</option>{CATEGORY_GROUPS.map(c=><option key={c.value} value={c.value}>{c.label}</option>)}</select><select aria-label=\"Prix\" name=\"price\" defaultValue={price}><option value=\"all\">Tous les prix</option><option value=\"free\">Gratuit</option><option value=\"paid\">Payant</option></select><select aria-label=\"Tri\" name=\"sort\" defaultValue={sort}><option value=\"recent\">Plus récents</option><option value=\"oldest\">Plus anciens</option></select><button type=\"submit\">Filtrer</button></form>\n",
      "  <form className=\"real-filters\" action=\"/events\"><input type=\"hidden\" name=\"status\" value={status}/><input aria-label=\"Rechercher un événement\" name=\"q\" defaultValue={q} placeholder=\"Rechercher un événement\"/><select aria-label=\"Catégorie\" name=\"category\" defaultValue={category}><option value=\"\">Toutes catégories</option>{Array.from(new Set([category,...['concerts','soirees','culture','sports','workshops','gastronomie','conferences','networking','mode','famille','humour','religieux','cinema','caritatif','enfants','gaming','tournee','salon','theatre','bien_etre','festival','auto_moto','autre']])).filter(Boolean).map(c=><option key={c} value={c}>{c.replaceAll('_',' ')}</option>)}</select><select aria-label=\"Prix\" name=\"price\" defaultValue={price}><option value=\"all\">Tous les prix</option><option value=\"free\">Gratuit</option><option value=\"paid\">Payant</option></select><select aria-label=\"Tri\" name=\"sort\" defaultValue={sort}><option value=\"recommended\">Ordre recommandé</option><option value=\"recent\">Date décroissante</option></select><button type=\"submit\">Filtrer</button></form>\n"
    ],
    [
      "  <div className=\"real-between\"><h2>Liste des événements</h2><span>{error?'—':count??0} événement(s)</span></div>\n  {error?<div className=\"real-empty\" role=\"alert\">Impossible de charger les événements. <Link href={href(status,requested)}>Réessayer</Link></div>:events.length===0?<div className=\"real-empty\"><h2>Aucun événement</h2><Link href=\"/events/new\">Créer un événement</Link> · <Link href=\"/events\">Voir tous</Link></div>:<div className=\"real-columns\"><section>{events.map(e=><Card key={e.id} event={e} featured={false} now={now}/>)}</section></div>}\n",
      "  <div className=\"real-between\"><h2>{statuses.find(s=>s[0]===status)?.[1]==='Tous'?'Tous les événements':statuses.find(s=>s[0]===status)?.[1]}</h2><span>{error?'—':count??0} événement(s)</span></div>\n  {error?<div className=\"real-empty\" role=\"alert\">Impossible de charger les événements. <Link href={href(status,requested)}>Réessayer</Link></div>:events.length===0?<div className=\"real-empty\"><h2>Aucun événement</h2><Link href=\"/events/new\">Créer un événement</Link> · <Link href=\"/events\">Voir tous</Link></div>:<div className={'real-columns'+(priority?' has-priority':'')}>{priority&&<section><h2>Ton prochain événement</h2><Card event={priority} featured now={now}/></section>}{others.length>0&&<section><h2>{priority?'Autres événements':'Liste des événements'}</h2>{others.map(e=><Card key={e.id} event={e} featured={false} now={now}/>)}</section>}</div>}\n"
    ]
  ],
  "app/(dashboard)/events/events-list.css": [
    [
      ".real-statuses a[aria-current]{background:var(--dash-orange,#FF5C1A);color:#191919;",
      ".real-statuses a[aria-current]{background:#FFF0E8;color:#B93808;"
    ]
  ]
}
module.exports=function beforeCor(path,source){
 for(const [current,previous] of changes[path]){
  assert.equal(source.split(current).length,2,'Unexpected COR change in '+path)
  source=source.replace(current,()=>previous)
 }
 return source
}
