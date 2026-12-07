'use client'

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import EventActions from '@/components/events/command-center/EventActions'
import { commandSnapshot } from '@/lib/events/command-center/selectors'
import { loadFusionData, fusionData, overviewItems, overviewAlerts, recentActivity, money } from '@/lib/events/command-center/fusion'
import type { Dataset, DemoEvent } from '@/lib/events/types'
import type { CommandMetrics } from '@/lib/events/command-center/contracts'
import Ticketing from '@/components/events/command-center/Ticketing'
import Participants from '@/components/events/command-center/Participants'
import Statistics from '@/components/events/command-center/Statistics'
import Entries from '@/components/events/command-center/Entries'
import Team from '@/components/events/command-center/Team'
import EventLivePreview from '@/components/events/EventLivePreview'
import { spaces, accessSpaces, lifecycleContext, nextTabIndex, eventDateLabel, eventCategoryLabel, type NavigationScenario, type Space, type AccessSpace } from '@/lib/events/command-center/navigation'

type ReadyScenario=Extract<NavigationScenario,{kind:'ready'}>

function EventHeader({scenario,onBack,onNavigate}:{scenario:ReadyScenario;onBack:()=>void;onNavigate:(space:Space,access?:AccessSpace)=>void}){
  const context=lifecycleContext[scenario.lifecycle]
  return <header className="cc-context cc-event-header">
    <button type="button" className="cc-back" onClick={onBack}>← Retour à Mes événements</button>
    <div className="cc-event-identity">
      <div className="cc-event-art" role="img" aria-label="Visuel de remplacement de l’événement">
        <span aria-hidden="true">looga<span className="cc-art-dot">.</span></span>
        <small aria-hidden="true">EVENT · ABIDJAN</small>
      </div>
      <div className="cc-event-copy">
        <div className="cc-event-tags"><span className="cc-state" data-state={scenario.lifecycle}>{context.label}</span><span className="cc-category">{eventCategoryLabel(scenario.category)}</span></div>
        <h2>{scenario.title}</h2>
        <dl className="cc-event-details">
          <div><dt>Lieu</dt><dd>{scenario.location.trim()||'Lieu à définir'}</dd></div>
          <div><dt>Début</dt><dd>{eventDateLabel(scenario.startsAt)}</dd></div>
          <div><dt>Fin</dt><dd>{eventDateLabel(scenario.endsAt)}</dd></div>
        </dl>
        <p className="cc-event-asof">Données fictives au {eventDateLabel(scenario.asOf)} · Heure d’Abidjan</p>
      </div>
    </div>
    <p role="status">{context.note}</p>
    {context.readOnly&&<p className="cc-readonly">Lecture seule</p>}
    <EventActions state={scenario.lifecycle} title={scenario.title} reserved={0} hybridNavigate={onNavigate}/>
  </header>
}

function Overview({data,event,metrics,state,onNavigate}:{data:Dataset;event:DemoEvent;metrics:CommandMetrics;state:ReadyScenario['lifecycle'];onNavigate:(space:Space,access?:AccessSpace)=>void}){
 const alerts=overviewAlerts(event,metrics,state),activity=recentActivity(data,event.id)
 return <div className="cc-overview">
  <div className="ep-command-kpis">{overviewItems(event,metrics).map(item=><div key={item.label}><span>{item.label}</span><strong>{item.value}</strong></div>)}</div>
  <section className="cc-subspace"><h4>Synthèse financière</h4><p>Estimations sur ventes confirmées, avant remboursements et reversements. Frais acheteur distincts ; frais de paiement supportés par Looga.</p><dl className="cc-financial-grid">{[['Ventes brutes',money(metrics.gross)],['Frais acheteur estimés (2 %)',money(metrics.buyerFeeEstimate)],['Commission organisateur estimée (8 %)',money(metrics.organizerCommissionEstimate)],['Revenus nets estimés',money(metrics.organizerNetEstimate)],['Solde disponible',money(metrics.availableBalance)]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>
  <section className="cc-subspace"><h4>Alertes</h4>{alerts.length?<ul className="cc-alert-list">{alerts.map(a=><li key={a}>{a}</li>)}</ul>:<p className="cc-empty">Aucune alerte dans les données de démonstration.</p>}</section>
  <section className="cc-subspace"><h4>Accès rapides</h4><div className="ep-action-bar">{[['Billetterie','ticketing'],['Participants','participants'],['Entrées','access'],['Informations','information']].map(([label,target])=><button key={target} type="button" className="ep-secondary" onClick={()=>onNavigate(target as Space,target==='access'?'entries':undefined)}>Voir {label.toLowerCase()}</button>)}</div></section>
  <section className="cc-subspace"><h4>Activité récente</h4>{activity.length?<ol className="cc-activity">{activity.map(a=><li key={a.id}><strong>{a.label}</strong><small>{eventDateLabel(a.at)}</small></li>)}</ol>:<p className="cc-empty">Aucune activité enregistrée.</p>}</section>
  <section className="cc-subspace"><h4>Statistiques</h4><Statistics data={data} event={event} canonical={metrics} stateOverride={state} compactOverview/></section>
 </div>
}
function Information({data,event}:{data:Dataset;event:DemoEvent}){
 const [show,setShow]=useState(false)
 return <div className="cc-information">
  <section className="cc-subspace"><h4>Informations complémentaires</h4><p>Nom, catégorie, lieu et dates figurent dans l’en-tête de l’événement.</p><dl className="cc-information-grid"><div><dt>Fuseau horaire</dt><dd>Abidjan · GMT</dd></div><div><dt>Visuel public</dt><dd>Non fourni dans les données fictives</dd></div><div><dt>Description et galerie</dt><dd>Non fournies</dd></div><div><dt>Programme détaillé</dt><dd>Non fourni</dd></div></dl></section>
  <section className="cc-subspace"><h4>Configuration déclarée</h4><p>{Object.values(event.configuration).filter(Boolean).length} / 4 éléments renseignés</p><progress className="cc-config-progress" aria-label="Complétude déclarée" max={4} value={Object.values(event.configuration).filter(Boolean).length}/><ul className="cc-configuration">{Object.entries(event.configuration).map(([key,ready])=><li key={key} data-ready={ready}>{({info:'Informations',location:'Lieu',media:'Visuels',ticketing:'Billetterie'} as Record<string,string>)[key]} : {ready?'Renseigné':'À compléter'}</li>)}</ul><p>La complétude déclarée ne confirme pas la présence des contenus publics dans la fixture.</p></section>
  <h4>Aperçu public</h4><p>Consulter la présentation du Studio existant. Données fictives, aucune transaction possible.</p>
  <button type="button" className="ep-secondary" aria-expanded={show} onClick={()=>setShow(v=>!v)}>{show?'Masquer l’aperçu public':'Afficher l’aperçu public'}</button>
  {show&&<div className="cc-info-preview"><EventLivePreview title={event.title} category={event.category} image="" date={event.startsAt?.slice(0,10)??''} time={event.startsAt?.slice(11,16)??''} location={event.location} tickets={data.ticketTypes.filter(t=>t.eventId===event.id).map(t=>({name:t.name,price:t.price,stock_total:t.capacity}))}/></div>}
 </div>
}
function EventSpaces({scenario,onBack}:{scenario:ReadyScenario;onBack:()=>void}) {
  const context=lifecycleContext[scenario.lifecycle]
  const [active,setActive]=useState<Space>(context.initial)
  const [access,setAccess]=useState<AccessSpace>('entries')
  const [category,setCategory]=useState<string|null>(null)
  const [working,setWorking]=useState<Dataset|null>(()=>{const result=loadFusionData(scenario.id);return result.kind==='ready'&&result.data.events[0]?fusionData(result.data,result.data.events[0].id):null})
  const [originalScans]=useState(()=>working?.scans??[])
  const snapshot=working?commandSnapshot({kind:'ready',data:working}):null
  const tabs=useRef<(HTMLButtonElement|null)[]>([])
  useEffect(()=>{const tab=tabs.current[spaces.findIndex(s=>s.id===active)],strip=tab?.parentElement;if(!tab||!strip)return;const a=tab.getBoundingClientRect(),b=strip.getBoundingClientRect();if(a.left<b.left+5)strip.scrollLeft+=a.left-b.left-5;else if(a.right>b.right-5)strip.scrollLeft+=a.right-b.right+5},[active])
  function keyDown(e:KeyboardEvent<HTMLButtonElement>,index:number){
    const next=nextTabIndex(index,spaces.length,e.key)
    if(next===null)return
    e.preventDefault()
    if(spaces[next].id!=='participants')setCategory(null)
    setActive(spaces[next].id)
    tabs.current[next]?.focus()
  }
  function navigate(space:Space,section?:AccessSpace){
    setActive(space)
    if(space!=='participants')setCategory(null)
    if(section)setAccess(section)
    tabs.current[spaces.findIndex(item=>item.id===space)]?.focus()
  }
  if(!working||snapshot?.kind!=='ready')return <section className="cc-space" role="status"><h2>Données indisponibles</h2><p>Impossible de présenter des indicateurs fiables.</p></section>
  const data=working,event=snapshot.event,metrics=snapshot.metrics,state=snapshot.lifecycle
  function update(next:Dataset){if(context.readOnly)return;const normalized=fusionData(next,event.id);if(normalized)setWorking(normalized)}
  return <div className="cc-navigation">
    <EventHeader scenario={scenario} onBack={onBack} onNavigate={navigate}/>
    <p className="cc-tabs-hint">Espaces de l’événement · faire défiler si nécessaire →</p>
    <div className="cc-tabs" role="tablist" aria-label="Espaces de l’événement">
      {spaces.map((space,index)=><button key={space.id} ref={el=>{tabs.current[index]=el}} type="button" role="tab" id={'cc-tab-'+space.id} aria-selected={active===space.id} aria-controls={'cc-panel-'+space.id} tabIndex={active===space.id?0:-1} onClick={()=>{if(space.id!=='participants')setCategory(null);setActive(space.id)}} onKeyDown={e=>keyDown(e,index)}>{space.label}</button>)}
    </div>
    {spaces.map(space=><section key={space.id} role="tabpanel" id={'cc-panel-'+space.id} aria-labelledby={'cc-tab-'+space.id} hidden={active!==space.id} tabIndex={0} className="cc-space">
      <h3>{space.label}</h3>
      <p className="cc-space-description">{space.description}</p>
      {active===space.id&&<>
        {space.id==='overview'&&<Overview data={data} event={event} metrics={metrics} state={state} onNavigate={navigate}/>}
        {space.id==='information'&&<Information data={data} event={event}/>}
        {space.id==='ticketing'&&<Ticketing data={data} event={event} canonical={metrics} stateOverride={state} onReservations={id=>{setCategory(id);navigate('participants')}}/>}
        {space.id==='participants'&&<Participants key={category??'all'} data={data} event={event} canonical={metrics} initialCategory={category} onBack={()=>navigate('ticketing')}/>}
        {space.id==='access'&&<>
          <div className="cc-access-switch" role="group" aria-label="Sections du contrôle d’accès">{accessSpaces.map(item=><button type="button" key={item.id} aria-pressed={access===item.id} aria-controls="cc-access-content" onClick={()=>setAccess(item.id)}>{item.label}</button>)}</div>
          <div className="cc-subspace" id="cc-access-content"><h4>{access==='entries'?'Entrées':'Équipe'}</h4>
            {access==='entries'?<Entries data={data} event={event} canonical={metrics} readOnly={context.readOnly||state!=='live'} onChange={update} onReset={()=>update({...data,scans:originalScans})}/>:<Team data={data} event={event} readOnly={context.readOnly} onChange={update}/>}
          </div>
        </>}
      </>}
    </section>)}
  </div>
}

export default function HybridTabs({scenarios}:{scenarios:readonly NavigationScenario[]}){
  const [selected,setSelected]=useState('S05')
  const [atList,setAtList]=useState(false)
  const listHeading=useRef<HTMLHeadingElement>(null)
  useEffect(()=>{if(atList)listHeading.current?.focus()},[atList])
  const scenario=scenarios.find(item=>item.id===selected)
  return <div className="cc-workspace">
    <div className="cc-scenario">
      <label htmlFor="cc-scenario">Scénario de démonstration</label>
      <select id="cc-scenario" value={selected} onChange={e=>{setSelected(e.target.value);setAtList(false)}}>{scenarios.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select>
    </div>
    {scenario?.kind==='ready'?(atList?<section className="cc-space cc-local-list" aria-labelledby="cc-list-title"><h2 ref={listHeading} tabIndex={-1} id="cc-list-title">Mes événements — démonstration</h2><p>Retour local au scénario sélectionné. La liste réelle n’est pas ouverte.</p><button type="button" className="cc-primary-action" onClick={()=>setAtList(false)}>Ouvrir {scenario.title}</button></section>:<EventSpaces key={scenario.id} scenario={scenario} onBack={()=>setAtList(true)}/>):<section className="cc-space" role="status"><h2>{scenario?.kind==='empty'?'Aucun événement':'Données indisponibles'}</h2><p>{scenario?.kind==='empty'?'Aucun espace de pilotage à afficher.':'Les espaces de pilotage ne sont pas accessibles sans données fiables.'}</p></section>}
  </div>
}
