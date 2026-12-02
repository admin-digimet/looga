'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

const navItems = [
  {
    href: '/',
    label: 'Vue d\'ensemble',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    href: '/events',
    label: 'Événements',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
  },
  {
    href: '/team',
    label: 'Mon équipe',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    href: '/payouts',
    label: 'Reversements',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <path d="M20 12V8H6a2 2 0 0 1 0-4h12v4" />
        <path d="M4 6v12a2 2 0 0 0 2 2h14v-4" />
        <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
      </svg>
    ),
  },
  {
    href: '/settings',
    label: 'Paramètres',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    ),
  },
]

export default function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const [defaultCollapsed, setDefaultCollapsed] = useState(false)
  const [studioCollapsed, setStudioCollapsed] = useState(true)
  const isStudio = pathname === '/events/new'
  const collapsed = isStudio ? studioCollapsed : defaultCollapsed
  const setCollapsed = isStudio ? setStudioCollapsed : setDefaultCollapsed

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <aside
      className={`
        h-full border-r flex flex-col flex-shrink-0
        ${isStudio ? 'bg-[#181818] text-white border-[#333333] max-md:hidden' : 'bg-base-200 border-base-300'}
        transition-all duration-200 ease-in-out motion-reduce:transition-none
        ${collapsed ? 'w-16' : isStudio ? 'w-60' : 'w-64'}
      `}
    >
      {/* Logo */}
      <div className={`border-b border-base-300 flex items-center ${collapsed ? 'p-4 justify-center' : 'p-6'}`}>
        {collapsed ? (
          <Link href="/" title="looga">
            <span className={`text-2xl font-heading font-extrabold ${isStudio ? 'text-[#FF5C1A]' : 'bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent'}`}>
              L
            </span>
          </Link>
        ) : (
          <Link href="/">
            <span className={`text-3xl font-heading font-extrabold ${isStudio ? 'text-[#FF5C1A]' : 'bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent'}`}>
              looga
            </span>
            <p className={`text-xs mt-0.5 ${isStudio ? "text-[#D6D3D1]" : "text-base-content/50"}`}>Espace organisateur</p>
          </Link>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-2 pb-4 flex flex-col gap-1">
        {navItems.map((item) => {
          const isActive =
            item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed ? item.label : undefined}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-xl text-sm font-medium transition-all
                ${collapsed ? 'px-0 py-3 justify-center' : 'px-4 py-3'}
                ${isActive
                  ? (isStudio ? 'bg-[#FF5C1A] text-[#191919]' : 'bg-primary text-primary-content shadow-sm')
                  : (isStudio ? 'text-[#D6D3D1] hover:bg-[#333333] hover:text-white' : 'text-base-content/70 hover:bg-base-300 hover:text-base-content')
                }
              `}
            >
              {item.icon}
              {!collapsed && (
                <span className="truncate">{item.label}</span>
              )}
            </Link>
          )
        })}
      </nav>

      {/* Toggle button — ancré en bas, au-dessus de la déconnexion */}
      <div className={`px-2 pb-1 flex ${collapsed ? 'justify-center' : 'justify-end'}`}>
        <button
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Agrandir la navigation' : 'Réduire la navigation'}
          title={collapsed ? 'Agrandir la navigation' : 'Réduire la navigation'}
          className={`w-8 h-8 flex items-center justify-center rounded-lg transition-all ${isStudio ? "text-white hover:bg-[#333333]" : "text-base-content/40 hover:bg-base-300 hover:text-base-content"}`}
        >
          {collapsed ? (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
              <polyline points="9 18 15 12 9 6" />
            </svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
              <polyline points="15 18 9 12 15 6" />
            </svg>
          )}
        </button>
      </div>

      {/* Déconnexion */}
      <div className="p-2 border-t border-base-300">
        <button
          onClick={handleLogout}
          title={collapsed ? 'Déconnexion' : undefined}
          className={`flex items-center gap-3 rounded-xl text-sm font-medium w-full transition-all
            ${isStudio ? 'text-[#D6D3D1] hover:bg-[#333333] hover:text-white' : 'text-base-content/60 hover:bg-base-300 hover:text-error'}
            ${collapsed ? 'px-0 py-3 justify-center' : 'px-4 py-3'}
          `}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          {!collapsed && <span>Déconnexion</span>}
        </button>
      </div>
    </aside>
  )
}
