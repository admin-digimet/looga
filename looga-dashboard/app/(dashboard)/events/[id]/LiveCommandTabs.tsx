'use client'
import {useEffect,useState,useRef,type ReactNode,type KeyboardEvent} from 'react'
import {spaces,nextTabIndex,type Space,type AccessSpace} from '@/lib/events/command-center/navigation'
type Props=Record<Space extends 'access'?never:Exclude<Space,'access'>,ReactNode>&{entries:ReactNode;team:ReactNode}
export default function LiveCommandTabs({overview,information,ticketing,participants,entries,team}:Props){
 const [active,setActive]=useState<Space>('overview'),[access,setAccess]=useState<AccessSpace>('entries')
 useEffect(()=>{if(location.hash==='#ticketing')setActive('ticketing')},[])
 const refs=useRef<(HTMLButtonElement|null)[]>([])
 const panels={overview,information,ticketing,participants}
 function key(e:KeyboardEvent<HTMLButtonElement>,i:number){const next=nextTabIndex(i,spaces.length,e.key);if(next===null)return;e.preventDefault();setActive(spaces[next].id);refs.current[next]?.focus()}
 return <div className="lc-stack"><nav className="lc-tabs" role="tablist" aria-label="Espaces de l’événement">{spaces.map((s,i)=><button key={s.id} ref={el=>{refs.current[i]=el}} type="button" role="tab" id={'lc-tab-'+s.id} aria-controls={'lc-panel-'+s.id} aria-selected={active===s.id} tabIndex={active===s.id?0:-1} onClick={()=>setActive(s.id)} onKeyDown={e=>key(e,i)}>{s.label}</button>)}</nav>
 {spaces.map(s=><section key={s.id} id={'lc-panel-'+s.id} role="tabpanel" aria-labelledby={'lc-tab-'+s.id} hidden={s.id!==active} tabIndex={0}>
 {s.id==='access'?<div className="lc-stack"><div className="lc-subtabs" aria-label="Contrôle d’accès"><button className="lc-button" type="button" aria-pressed={access==='entries'} onClick={()=>setAccess('entries')}>Entrées</button><button className="lc-button" type="button" aria-pressed={access==='team'} onClick={()=>setAccess('team')}>Équipe</button></div>{active==='access'&&(access==='entries'?entries:team)}</div>:panels[s.id]}</section>)}</div>
}
