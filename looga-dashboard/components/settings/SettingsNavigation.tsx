'use client'
import type { ReactNode } from 'react'
const icons:Record<string,string>={'Organisation':'M3 21V7l9-4 9 4v14H3 M9 21v-6h6v6 M7 9h2 M15 9h2','Personnalisation':'M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 1-4 2 2 0 0 1 1-4h3a2 2 0 0 0 2-2 9 9 0 0 0-9-8 M7 10h.01 M10 6h.01 M15 7h.01','Localisation':'M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0 M12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6','Présence en ligne':'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M3 12h18 M12 3c-5 5-5 13 0 18 5-5 5-13 0-18','Vérification':'M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6z M8 12l3 3 5-6','Préférences':'M5 17h14l-2-3V9a5 5 0 0 0-10 0v5z M10 20h4','Informations personnelles':'M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8 M4 21v-2a8 8 0 0 1 16 0v2','Coordonnées':'M3 5h18v14H3z M3 5l9 8 9-8','Sécurité':'M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6z M8 12l3 3 5-6','Confidentialité':'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3','Gestion du compte':'M4 7h16 M4 17h16 M9 4v6 M15 14v6','Modifier':'M4 16l-1 5 5-1L20 8l-4-4z M14 6l4 4','Photo':'M3 7h5l2-3h4l2 3h5v13H3z M12 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6','Flèche':'M5 12h14 M14 7l5 5-5 5'}
export function PreferenceIcon({name}:{name:string}){return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]||icons['Gestion du compte']}/></svg>}
export function SettingsNavigation({sections,active,onChange,locked=false}:{sections:readonly string[];active:number;onChange:(index:number)=>void;locked?:boolean}){
  return <nav className="preferences-navigation" aria-label="Rubriques">
    <div className="preferences-desktop">{sections.map((s,i)=><button key={s} type="button" aria-current={active===i?'true':undefined} disabled={locked} onClick={()=>onChange(i)}><PreferenceIcon name={s}/><span>{s}</span></button>)}</div>
    <div className="preferences-mobile"><label htmlFor="preferences-section">Rubrique</label><select id="preferences-section" value={active} disabled={locked} onChange={e=>onChange(Number(e.target.value))}>{sections.map((s,i)=><option key={s} value={i}>{s}</option>)}</select></div>
  </nav>
}
export function Detail({label,children}:{label:string;children:ReactNode}){return <div><dt>{label}</dt><dd>{children}</dd></div>}
export function Unavailable(){return <span className="preferences-unavailable">Indisponible actuellement</span>}
export function Notice({children}:{children:ReactNode}){return <p className="preferences-note">{children}</p>}
