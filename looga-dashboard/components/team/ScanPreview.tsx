'use client'
import {useState} from 'react'
import {scanPreviewProvider as provider,type Action,type State,type Result} from '@/lib/team/scan-preview'
const resultLabels:Record<Result,string>={valid:'Billet valide',duplicate:'Billet déjà utilisé',invalid:'Billet invalide',provisional:'Contrôle provisoire',error:'Contrôle indisponible',denied:'Contrôle refusé'}
const flags:[keyof Pick<State,'online'|'session'|'active'|'assigned'|'eligible'|'orgAllowed'|'durable'|'cacheValid'|'clockValid'>,string][]=[['online','Connexion disponible'],['session','Session valide'],['active','Compte actif (serveur)'],['assigned','Affectation effective (serveur)'],['eligible','Événement éligible'],['orgAllowed','Organisation autorisée'],['durable','Stockage durable simulé'],['cacheValid','Cache valide'],['clockValid','Horloge fiable']]
const labels={pending:'En attente',retry:'À réessayer',confirmed:'Confirmé',rejected:'À réconcilier'}
export default function ScanPreview({onBack}:{onBack:()=>void}){
 const [s,setS]=useState(provider.initial),[ticket,setTicket]=useState('B-001'),[quantity,setQuantity]=useState(1),[fault,setFault]=useState(false),[lost,setLost]=useState(false),[syncFault,setSyncFault]=useState(false)
 const dispatch=(a:Action)=>setS(old=>provider.dispatch(old,a))
 const m=provider.metrics(s),remaining=s.grant?Math.max(0,Math.ceil((s.grant.expires-s.now)/60000)):0
 const reset=()=>{setS(provider.initial());setTicket('B-001');setQuantity(1);setFault(false);setLost(false);setSyncFault(false)}
 const own=s.scope.org==='org-demo'&&s.scope.agent==='agent-demo'&&s.scope.event==='event-demo'
 const queue=s.queue.filter(q=>q.op.scope.org===s.scope.org&&q.op.scope.agent===s.scope.agent&&q.op.scope.event===s.scope.event&&q.op.scope.device===s.scope.device)
 return <main className="team-preview" aria-labelledby="scan-preview-title">
 <header className="team-preview-brand"><p className="team-preview-logo">looga<span>.</span> <small>SCAN</small></p><p className="team-preview-label">SIMULATION LOCALE · AUCUN BILLET RÉEL</p></header>
 <div className="tp-row"><button className="tp-link" type="button" onClick={onBack}>← Retour à Mon équipe</button><button className="tp-button" type="button" onClick={reset}>Réinitialiser la simulation Scan</button></div>
 <h1 id="scan-preview-title">Autorisations et synchronisation Scan</h1><p className="tp-note">Modèle transactionnel et stockage fictifs. Aucune caméra, connexion métier, donnée réelle ni persistance native. Les droits et admissions réels restent verrouillés.</p>
 <div className="tp-scan-grid">
 <section className="tp-card tp-stack"><h2>Autorisations</h2><p className="tp-status">{s.online?provider.authorized(s)?'Contrôle en ligne autorisé':'Contrôle en ligne refusé':provider.offlineAllowed(s)?'Contrôle provisoire autorisé':'Contrôle hors ligne interdit'}</p>
 <label>Compte de démonstration<select value={own?'own':'other'} onChange={e=>dispatch({type:'switch',org:e.target.value==='own'?'org-demo':'org-other',agent:e.target.value==='own'?'agent-demo':'agent-other',event:e.target.value==='own'?'event-demo':'event-other'})}><option value="own">Koffi Kouamé — Abidjan Events</option><option value="other">Compte extérieur (refus)</option></select></label>
 {flags.map(([key,label])=><label className="tp-check" key={key}><input type="checkbox" checked={s[key]} onChange={e=>dispatch({type:'flag',key,value:e.target.checked})}/>{label}</label>)}
 <button type="button" className="tp-button tp-primary" onClick={()=>dispatch({type:'grant'})}>Renouveler l’autorisation temporaire</button>
 <p>Autorisation hors ligne : {remaining} min restante(s)</p><p>Horloge : {new Date(s.now).toISOString().slice(11,16)} GMT</p>
 <div className="tp-controls"><button className="tp-button" type="button" onClick={()=>dispatch({type:'advance',minutes:5})}>Avancer de 5 min</button><button className="tp-button" type="button" onClick={()=>dispatch({type:'advance',minutes:15})}>Avancer de 15 min</button><button className="tp-button" type="button" onClick={()=>dispatch({type:'restart'})}>Simuler un redémarrage</button></div>
 </section>
 <section className="tp-card tp-stack"><h2>Contrôle d’un billet fictif</h2>
 <label>Billet de démonstration<select value={ticket} onChange={e=>setTicket(e.target.value)}>{[['B-001','B-001 · billet valide'],['B-002','B-002 · déjà utilisé'],['B-003','B-003 · paiement en attente'],['B-004','B-004 · annulé'],['B-005','B-005 · 3 places'],['B-006','B-006 · expiré'],['B-007','B-007 · autre événement'],['B-008','B-008 · capacité inconnue']].map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
 <label>Quantité demandée<input type="number" min={1} max={3} value={quantity} onChange={e=>setQuantity(Number(e.target.value))}/></label>
 <label className="tp-check"><input type="checkbox" checked={fault} onChange={e=>setFault(e.target.checked)}/>Simuler une erreur d’écriture</label>
 <label className="tp-check"><input type="checkbox" checked={lost} onChange={e=>setLost(e.target.checked)}/>Simuler une réponse serveur perdue</label>
 <button type="button" className="tp-button tp-primary" onClick={()=>{dispatch({type:'scan',ticket,quantity,fault,lostReply:lost});setFault(false);setLost(false)}}>Contrôler le billet</button>
 {s.last&&<div className={'tp-scan-result tp-scan-'+s.last.result} role="status"><strong>{resultLabels[s.last.result]}</strong><p>{s.last.message}</p>{s.last.quantity>0&&<small>{s.last.quantity} admission(s) confirmée(s)</small>}</div>}
 </section></div>
 <section className="tp-card tp-stack"><h2>File de synchronisation</h2><p>{m.pending} opération(s) en attente · {m.rejected} rejet(s) à réconcilier</p>
 <label className="tp-check"><input type="checkbox" checked={syncFault} onChange={e=>setSyncFault(e.target.checked)}/>Simuler une erreur de synchronisation</label>
 <div className="tp-controls"><button type="button" className="tp-button tp-primary" disabled={!m.pending} onClick={()=>dispatch({type:'sync',fault:syncFault})}>Synchroniser les opérations</button><button type="button" className="tp-button" disabled={!m.pending} onClick={()=>dispatch({type:'sync',limit:1,fault:syncFault})}>Synchroniser une opération</button></div>
 {!queue.length&&<p>Aucune opération pour ce compte.</p>}
 {queue.map(q=><article className="tp-row tp-divider" key={q.op.id}><div><strong>{q.op.id}</strong><small>{q.op.ticket} · {labels[q.status]}</small></div>{['pending','retry'].includes(q.status)&&<button className="tp-button" type="button" onClick={()=>dispatch({type:'retry',id:q.op.id})}>Réessayer {q.op.id}</button>}{q.reply&&<small>{q.reply.message}</small>}</article>)}
 </section>
 <section className="tp-card tp-stack"><h2>Restitution Organizer (simulation)</h2><div className="tp-kpis">{[['Scans confirmés',m.confirmed],['Admissions confirmées',m.admissions],['Doublons',m.duplicates],['Rejets signalés',m.rejected],['Non attribués',m.unattributed],['En attente sur appareil','—']].map(([label,n])=><div className="tp-card" key={label}><small>{label}</small><strong className="tp-number">{n}</strong></div>)}</div><p>Les opérations encore locales ne sont pas connues d’Organizer. Les chiffres ci-dessus proviennent exclusivement du registre serveur fictif et des rejets réconciliés de ce modèle.</p><small>Journal technique : {s.log.length} opération(s) fictive(s), sans QR, jeton ou donnée personnelle.</small></section>
 </main>
}
