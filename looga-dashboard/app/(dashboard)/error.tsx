'use client'
import {useRouter} from 'next/navigation'
import {useTransition} from 'react'
import './route-state.css'
export default function ErrorPage({reset}:{error:Error;reset:()=>void}){
 const router=useRouter(),[pending,startTransition]=useTransition()
 return <div className="pro-dashboard" data-route-state="error"><section className="dash-panel dash-stack" role="alert"><h2>Impossible de charger cette page</h2><p>Vérifie ta connexion et réessaie.</p><button className="dash-button" data-variant="secondary" disabled={pending} onClick={()=>startTransition(()=>{router.refresh();reset()})}>{pending?'Chargement…':'Réessayer'}</button></section></div>
}
