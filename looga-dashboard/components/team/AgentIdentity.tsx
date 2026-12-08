import type {ReactNode} from 'react'
export default function AgentIdentity({displayName,active,onOpen,children}:{displayName:string;active:boolean;onOpen:()=>void;children?:ReactNode}){
 return <><button type="button" className="tp-link" onClick={onOpen}>{displayName}</button><small>Agent de contrôle</small><span className={active?'tp-status tp-active':'tp-status'}>{active?'Actif':'Inactif'}</span>{children}</>
}
