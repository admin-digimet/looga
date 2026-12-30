'use client';

import { Suggestions } from './experience/Suggestions';
import { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Home,
  Heart,
  Ticket,
  Search,
  MapPin,
  UserRound,
  X,
} from 'lucide-react';
import { ProfileMenu } from '@/components/ProfileMenu';
import { useAuthStore } from '@/lib/store/authStore';
import { CITIES } from '../../packages/event-ui/city-catalog';

function SearchBox({ initial, cities }: { initial: string; cities: string }) {
  const [value, setValue] = useState(initial);
  const router = useRouter();
  const account = useAuthStore((s) => s.user?.id);
  const key = 'looga.recent.' + (account || 'guest');
  const [recent, setRecent] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(false);
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || '[]');
      setRecent(
        Array.isArray(saved)
          ? saved.filter((v) => typeof v === 'string').slice(0, 5)
          : [],
      );
    } catch {
      setRecent([]);
    }
  }, [key]);
  function remember(next: string[]) {
    setRecent(next);
    try {
      sessionStorage.setItem(key, JSON.stringify(next));
    } catch {}
  }
  function submit(city = cities, query = value) {
    setOpen(false);
    if (query.trim())
      remember(
        [query.trim(), ...recent.filter((v) => v !== query.trim())].slice(0, 5),
      );
    const params = new URLSearchParams(
      location.pathname === '/search' ? location.search : '',
    );
    for (const [key, v] of [
      ['cities', city],
      ['q', query.trim()],
    ]) {
      if (v) params.set(key, v);
      else params.delete(key);
    }
    const href = '/search' + (params.size ? '?' + params : '');
    // Match Explorer's client-side URL updates on the current catalogue.
    if (location.pathname === '/search') {
      window.history.pushState(null, '', href);
    } else {
      router.push(href);
    }
  }
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="contents lg:flex lg:min-w-0 lg:items-center lg:rounded-xl lg:bg-[#F8F7FA]"
    >
      <div
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.currentTarget.querySelector('input')?.focus();
            setOpen(false);
          }
        }}
        className="relative flex min-w-0 flex-1 max-lg:col-span-full max-lg:row-start-2 max-lg:pr-12 min-h-12 items-center rounded-xl bg-[#F8F7FA] pl-3"
      >
        <input
          aria-label="Rechercher un événement"
          placeholder="Rechercher un événement…"
          className="min-w-0 flex-1 placeholder:text-[#665B70]"
          value={value}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setValue(e.target.value);
            setOpen(true);
          }}
        />
        {open && (
          <Suggestions
            term={value.trim()}
            cities={cities}
            recent={recent}
            clear={() => remember([])}
            choose={(v) => {
              setValue(v);
              submit(cities, v);
            }}
          />
        )}
        {value && (
          <button
            type="button"
            aria-label="Effacer la recherche"
            onClick={() => {
              setValue('');
              if (initial) submit(cities, '');
            }}
          >
            <X size={18} />
          </button>
        )}
      </div>
      <label className="flex min-w-0 w-full lg:w-40 items-center max-lg:rounded-xl max-lg:bg-[#F1E9FF] lg:border-l lg:border-[#cfc6da] px-2 text-[#351850]">
        <MapPin size={18} />
        <select
          aria-label="Ville"
          value={cities}
          onChange={(e) => submit(e.target.value)}
          className="h-11 min-w-0 flex-1"
        >
          <option value="">Toutes les villes</option>
          {cities.includes(',') && (
            <option value={cities}>{cities.split(',').length} villes</option>
          )}
          {CITIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <button
        aria-label="Rechercher"
        className="relative size-12 shrink-0 rounded-xl bg-[#622CBD] text-white max-lg:col-span-full max-lg:row-start-2 max-lg:justify-self-end"
      >
        <Search size={19} />
      </button>
    </form>
  );
}

function SearchControls() {
  const params = useSearchParams();
  const q = params.get('q') ?? '';
  return <SearchBox key={q} initial={q} cities={params.get('cities') ?? ''} />;
}

export function PublicHeader() {
  const path = usePathname();
  const { isAuthenticated, isLoading } = useAuthStore();
  const account = isAuthenticated ? '/profile' : '/auth/login';
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const update = () =>
      setCompact((previous) => scrollY > (previous ? 70 : 90));
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  const hasTabs = [
    '/',
    '/search',
    '/favorites',
    '/profile',
    '/tickets',
  ].includes(path);
  const tabs = [
    ['/', 'Accueil', Home],
    ['/search', 'Explorer', Search],
    ['/tickets', 'Billets', Ticket],
    ['/favorites', 'Favoris', Heart],
    [account, 'Compte', UserRound],
  ] as const;
  return (
    <header
      data-compact={compact}
      className="fusion-nav relative z-40 bg-white text-sm font-semibold text-[#261B31]"
    >
      <div className="mx-auto grid max-w-[1400px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1 px-2 py-2 lg:flex lg:gap-4 lg:px-9">
        <Link
          href="/"
          className="font-heading mr-auto text-[23px] min-[390px]:text-[30px] font-extrabold tracking-[-2px] text-[#FF5C1A]"
          aria-label="Looga — Accueil"
        >
          looga.
        </Link>
        <Link className="max-lg:hidden!" href="/search">
          Découvrir
        </Link>
        <Link className="max-lg:hidden!" href="/organisateur">
          Organisateurs
        </Link>
        <div className="min-w-0 max-lg:contents lg:flex-1">
          <Suspense
            fallback={<div className="col-span-full row-start-2 h-12" />}
          >
            <SearchControls />
          </Suspense>
        </div>
        <div className="hidden lg:flex">
          <Link href="/favorites" aria-label="Favoris">
            <Heart />
          </Link>
          <Link href="/tickets" aria-label="Billets">
            <Ticket />
          </Link>
        </div>
        <div className={hasTabs ? 'max-lg:hidden' : 'row-start-1 col-start-3'}>
          {isLoading ? (
            <span className="block size-12" />
          ) : isAuthenticated ? (
            <ProfileMenu />
          ) : (
            <Link href={account} aria-label="Se connecter">
              <UserRound />
              <span className="hidden xl:inline">Connexion</span>
            </Link>
          )}
        </div>
      </div>
      {hasTabs && (
        <nav
          aria-label="Navigation mobile"
          className="fixed inset-x-0 bottom-0 grid grid-cols-5 bg-white pb-[env(safe-area-inset-bottom)] text-[.6875rem] lg:hidden"
        >
          {tabs.map(([href, label, Icon]) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? 'page' : undefined}
              className="flex-col gap-1 py-2 aria-[current]:text-[#622CBD]"
            >
              <Icon size={20} aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
