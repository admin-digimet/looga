import type { ButtonHTMLAttributes, ReactNode } from 'react'
export function DashboardPanel({children,tone='light'}:{children:ReactNode;tone?:'light'|'dark'}) {
 return <section className="dash-panel dash-stack" data-tone={tone}>{children}</section>
}
export function DashboardButton({variant='primary',...props}:ButtonHTMLAttributes<HTMLButtonElement>&{variant?:'primary'|'secondary'|'ghost'}) {
 return <button {...props} type={props.type??'button'} className={['dash-button',props.className].filter(Boolean).join(' ')} data-variant={variant}/>
}
export function DashboardNotice({children,tone='info'}:{children:ReactNode;tone?:'success'|'warning'|'error'|'info'}) {
 return <div className="dash-notice" data-tone={tone} role={tone==='error'?'alert':undefined}>{children}</div>
}
export function DashboardLoading(){
 return <div role="status" className="dash-stack"><p className="dash-muted">Chargement de la simulation…</p><div aria-hidden="true" className="dash-stack"><div className="dash-skeleton w-3/4"/><div className="dash-skeleton w-1/2"/><div className="dash-skeleton w-full"/></div></div>
}
export function DashboardEmpty({title,detail}:{title:string;detail:string}){
 return <div className="dash-stack"><h2>{title}</h2><p className="dash-muted">{detail}</p></div>
}
