'use client'

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { eventActions } from '@/lib/events/actions'
import { spaces, accessSpaces, lifecycleContext, nextTabIndex, headerPrimary, headerSecondaryTarget, eventDateLabel, eventCategoryLabel, type NavigationScenario, type Space, type AccessSpace } from '@/lib/events/command-center/navigation'

type ReadyScenario=Extract<NavigationScenario,{kind:'ready'}>

function EventHeader({scenario,onBack,onNavigate}:{scenario:ReadyScenario;onBack:()=>void;onNavigate:(space:Space,access?:AccessSpace)=>void}){
  const context=lifecycleContext[scenario.lifecycle]
  const primary=headerPrimary[scenario.lifecycle]
  const [expanded,setExpanded]=useState(false)
  const menuRoot=useRef<HTMLDivElement>(null)
  const trigger=useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    if(!expanded)return
    const close=(event:PointerEvent)=>{if(!menuRoot.current?.contains(event.target as Node))setExpanded(false)}
    document.addEventListener('pointerdown',close)
    return ()=>document.removeEventListener('pointerdown',close)
  },[expanded])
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
    <div className="cc-header-actions">
      <button type="button" className="cc-primary-action" onClick={()=>onNavigate(primary.space,primary.space==='access'?'entries':undefined)}>{primary.label}</button>
      <div className="cc-action-root" ref={menuRoot} onKeyDown={e=>{if(e.key==='Escape'&&expanded){e.preventDefault();setExpanded(false);trigger.current?.focus()}}}>
        <button type="button" className="cc-more-action" ref={trigger} aria-expanded={expanded} aria-controls="cc-secondary-actions" onClick={()=>setExpanded(v=>!v)}>Plus d’actions <span aria-hidden="true">⌄</span></button>
        <div className="cc-action-popover" id="cc-secondary-actions" hidden={!expanded} role="group" aria-label="Actions secondaires">
          {eventActions[scenario.lifecycle].secondary.map(action=>{
            const target=action.sensitive?null:headerSecondaryTarget(scenario.lifecycle,action.label)
            return <button type="button" key={action.label} disabled={!target} onClick={()=>{if(target){setExpanded(false);onNavigate(target.space,target.access)}}}>{action.label}{!target&&<small> · Non disponible</small>}</button>
          })}
          <p>Seules les navigations locales sont actives. Actions métier reportées.</p>
          <button type="button" onClick={()=>{setExpanded(false);trigger.current?.focus()}}>Fermer</button>
        </div>
      </div>
    </div>
  </header>
}

function EventSpaces({scenario,onBack}:{scenario:ReadyScenario;onBack:()=>void}) {
  const context=lifecycleContext[scenario.lifecycle]
  const [active,setActive]=useState<Space>(context.initial)
  const [access,setAccess]=useState<AccessSpace>('entries')
  const tabs=useRef<(HTMLButtonElement|null)[]>([])
  function keyDown(e:KeyboardEvent<HTMLButtonElement>,index:number){
    const next=nextTabIndex(index,spaces.length,e.key)
    if(next===null)return
    e.preventDefault()
    setActive(spaces[next].id)
    tabs.current[next]?.focus()
  }
  function navigate(space:Space,section?:AccessSpace){
    setActive(space)
    if(section)setAccess(section)
    tabs.current[spaces.findIndex(item=>item.id===space)]?.focus()
  }
  return <div className="cc-navigation">
    <EventHeader scenario={scenario} onBack={onBack} onNavigate={navigate}/>
    <div className="cc-tabs" role="tablist" aria-label="Espaces de l’événement">
      {spaces.map((space,index)=><button key={space.id} ref={el=>{tabs.current[index]=el}} type="button" role="tab" id={'cc-tab-'+space.id} aria-selected={active===space.id} aria-controls={'cc-panel-'+space.id} tabIndex={active===space.id?0:-1} onClick={()=>setActive(space.id)} onKeyDown={e=>keyDown(e,index)}>{space.label}</button>)}
    </div>
    {spaces.map(space=><section key={space.id} role="tabpanel" id={'cc-panel-'+space.id} aria-labelledby={'cc-tab-'+space.id} hidden={active!==space.id} tabIndex={0} className="cc-space">
      <h3>{space.label}</h3>
      <p>{space.description}</p>
      {space.id==='overview'&&<div className="cc-subspace"><h4>Statistiques</h4><p>Intégrées à la vue d’ensemble lors du lot CC04.07.</p></div>}
      {space.id==='access'&&<>
        <div className="cc-access-switch" role="group" aria-label="Sections du contrôle d’accès">
          {accessSpaces.map(item=><button type="button" key={item.id} aria-pressed={access===item.id} aria-controls="cc-access-content" onClick={()=>setAccess(item.id)}>{item.label}</button>)}
        </div>
        <div className="cc-subspace" id="cc-access-content" aria-live="polite"><h4>{access==='entries'?'Entrées':'Équipe'}</h4><p>{access==='entries'?'Contrôle des entrées — lot CC04.11.':'Gestion de l’équipe — lot CC04.12.'}</p></div>
      </>}
      <p className="cc-placeholder">Navigation de démonstration. Le contenu détaillé sera intégré dans les lots suivants.</p>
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
