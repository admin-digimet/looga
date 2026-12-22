'use client'
import { useEffect, useState, type ReactNode } from 'react'

const key = 'looga.events.view'
export default function EventView({children}:{children:ReactNode}) {
  const [grid,setGrid] = useState(false)
  useEffect(()=>{
    try { setGrid(localStorage.getItem(key)==='grid') } catch { /* Private browsing */ }
  },[])
  return <div className={grid?'event-grid':'event-list'}>
    <div className="event-view" role="group" aria-label="Présentation des événements">
      {['Liste','Grille'].map((label,i)=><button type="button" key={label} aria-pressed={grid===!!i}
        onClick={()=>{
          setGrid(!!i)
          try { localStorage.setItem(key,i?'grid':'list') } catch { /* Keep the in-memory choice */ }
        }}>{label}</button>)}
    </div>
    {children}
  </div>
}
