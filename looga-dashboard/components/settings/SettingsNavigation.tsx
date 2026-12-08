'use client'
import type { ReactNode } from 'react'
export function SettingsNavigation({sections,active,onChange,locked=false}:{sections:readonly string[];active:number;onChange:(index:number)=>void;locked?:boolean}){
  return <nav className="preferences-navigation" aria-label="Rubriques">
    <div className="preferences-desktop">{sections.map((s,i)=><button key={s} type="button" aria-current={active===i?'true':undefined} disabled={locked} onClick={()=>onChange(i)}>{s}</button>)}</div>
    <div className="preferences-mobile"><label htmlFor="preferences-section">Rubrique</label><select id="preferences-section" value={active} disabled={locked} onChange={e=>onChange(Number(e.target.value))}>{sections.map((s,i)=><option key={s} value={i}>{s}</option>)}</select></div>
  </nav>
}
export function Detail({label,children}:{label:string;children:ReactNode}){return <div><dt>{label}</dt><dd>{children}</dd></div>}
export function Unavailable(){return <span className="preferences-unavailable">Fonctionnalité à raccorder</span>}
export function Notice({children}:{children:ReactNode}){return <p className="preferences-note">{children}</p>}
