'use client'

import { useRef, useState, type KeyboardEvent } from 'react'
import { spaces, accessSpaces, lifecycleContext, nextTabIndex, type NavigationScenario, type Space, type AccessSpace } from '@/lib/events/command-center/navigation'

function EventSpaces({scenario}:{scenario:Extract<NavigationScenario,{kind:'ready'}>}) {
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
  return <div className="cc-navigation">
    <header className="cc-context">
      <span className="cc-state">{context.label}</span>
      <h2>{scenario.title}</h2>
      <p role="status">{context.note}</p>
      {context.readOnly&&<p className="cc-readonly">Lecture seule</p>}
    </header>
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
  const scenario=scenarios.find(item=>item.id===selected)
  return <div className="cc-workspace">
    <div className="cc-scenario">
      <label htmlFor="cc-scenario">Scénario de démonstration</label>
      <select id="cc-scenario" value={selected} onChange={e=>setSelected(e.target.value)}>{scenarios.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select>
    </div>
    {scenario?.kind==='ready'?<EventSpaces key={scenario.id} scenario={scenario}/>:<section className="cc-space" role="status"><h2>{scenario?.kind==='empty'?'Aucun événement':'Données indisponibles'}</h2><p>{scenario?.kind==='empty'?'Aucun espace de pilotage à afficher.':'Les espaces de pilotage ne sont pas accessibles sans données fiables.'}</p></section>}
  </div>
}
