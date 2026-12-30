'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Camera,
  Check,
  ChevronRight,
  FileText,
  Headphones,
  LayoutDashboard,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  Ticket,
  User as UserIcon,
  X,
  type LucideIcon,
} from 'lucide-react';
import { TicketList } from '@/components/tickets/TicketList';
import { PublicHeader } from '@/components/PublicHeader';
import { useAuthStore } from '@/lib/store/authStore';
import { useLogout } from '@/hooks/useAuth';
import {
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  DASHBOARD_URL,
} from '@/lib/constants';

const panel =
  'rounded-2xl border border-[var(--ux-line)] bg-white overflow-hidden';
const primary =
  'rounded-xl fusion-action text-ink font-bold px-4 py-3 text-sm disabled:opacity-50';
const secondary =
  'rounded-xl border border-[var(--ux-line)] px-4 py-3 text-sm font-semibold';
const titles: Record<string, string> = {
  informations: 'Informations personnelles',
  billets: 'Réception des billets',
  notifications: 'Notifications',
  securite: 'Sécurité et confidentialité',
  aide: 'Centre d’aide',
  legal: 'Informations légales',
  suppression: 'Supprimer mon compte',
};
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
        {title}
      </h2>
      <div className={`${panel} divide-y divide-[var(--ux-line)]`}>
        {children}
      </div>
    </section>
  );
}
function Item({
  icon: Icon,
  title,
  detail,
  href,
  onClick,
}: {
  icon: LucideIcon;
  title: string;
  detail?: string;
  href?: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      <Icon className="w-5 h-5 text-[var(--ux-brand)] shrink-0" />
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-medium break-words">{title}</span>
        {detail && (
          <span
            className={`block text-xs mt-1 break-words ${detail === 'Vérifié' ? 'text-green-800' : 'text-ink-muted'}`}
          >
            {detail}
          </span>
        )}
      </span>
      <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" />
    </>
  );
  const cls =
    'flex w-full items-center gap-3 p-4 text-left hover:bg-[var(--ux-soft)] focus-visible:outline focus-visible:outline-[#FF5C1A]';
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {body}
    </button>
  );
}
function Toggle({
  title,
  detail,
  checked,
  onChange,
  disabled = false,
}: {
  title: string;
  detail: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 p-4">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">{title}</p>
        <p className="text-xs text-ink-muted mt-1">{detail}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-label={title}
        aria-checked={checked}
        disabled={disabled}
        onClick={onChange}
        className={`w-12 h-6 rounded-full p-1 flex items-center shrink-0 ${checked ? 'bg-[var(--ux-brand)] justify-end' : 'bg-[var(--ux-soft)] justify-start'} disabled:opacity-40`}
      >
        <span className="w-4 h-4 rounded-full bg-white" />
      </button>
    </div>
  );
}
function Note({ children }: { children: ReactNode }) {
  return <p className="text-sm text-ink-muted leading-relaxed">{children}</p>;
}
function Sheet({
  title,
  children,
  close,
  busy,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  busy: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => {
      el?.close();
    };
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) close();
      }}
      className="fixed inset-x-0 bottom-0 top-auto mx-auto my-0 w-full max-w-none rounded-t-3xl border border-[var(--ux-line)] bg-white text-ink p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] backdrop:bg-black/70 sm:inset-0 sm:m-auto sm:w-[min(92vw,440px)] sm:rounded-2xl max-h-[90dvh] overflow-y-auto"
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="font-heading font-bold text-xl">{title}</h2>
        <button aria-label="Fermer" disabled={busy} onClick={close}>
          <X className="w-5 h-5" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export default function ProfileScreen() {
  const params = useParams<{ section?: string }>();
  const section = params?.section ?? '';
  const router = useRouter();
  const { user, isLoading, isAuthenticated, getFreshToken, login } =
    useAuthStore();
  const logout = useLogout();
  const [modal, setModal] = useState<
    'name' | 'avatar' | 'email' | 'phone' | 'logout' | null
  >(null);
  const [name, setName] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [remove, setRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [prefs, setPrefs] = useState({
    email: false,
    whatsapp: false,
    reminders: true,
    recommendations: false,
    offers: false,
  });
  const [prefsOwner, setPrefsOwner] = useState('');
  useEffect(() => {
    if (!user?.id) return;
    const defaults = {
      email: false,
      whatsapp: false,
      reminders: true,
      recommendations: false,
      offers: false,
    };
    try {
      const raw = JSON.parse(
        localStorage.getItem('looga_profile_draft_' + user.id) || '{}',
      );
      for (const k of Object.keys(defaults) as (keyof typeof defaults)[]) {
        if (typeof raw[k] === 'boolean') defaults[k] = raw[k];
      }
    } catch {}
    setPrefs(defaults);
    setPrefsOwner(user.id);
  }, [user?.id]);
  function toggle(k: keyof typeof prefs) {
    if (!user || prefsOwner !== user.id) return;
    const next = { ...prefs, [k]: !prefs[k] };
    try {
      localStorage.setItem(
        'looga_profile_draft_' + user.id,
        JSON.stringify(next),
      );
      setPrefs(next);
    } catch {
      setNotice('Impossible d’enregistrer sur cet appareil.');
    }
  }
  const [verified, setVerified] = useState<{
    email: boolean;
    phone: boolean;
  } | null>(null);
  const [query, setQuery] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const leaving = useRef(false);
  useEffect(() => {
    if (!isLoading && !isAuthenticated && !leaving.current)
      router.replace('/auth/login');
  }, [isLoading, isAuthenticated, router]);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  useEffect(() => {
    let alive = true;
    setVerified(null);
    if ((section === 'informations' || section === 'billets') && user?.id) {
      (async () => {
        try {
          const token = await getFreshToken();
          if (!token) return;
          const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
            headers: {
              apikey: SUPABASE_ANON_KEY,
              Authorization: `Bearer ${token}`,
            },
          });
          if (!r.ok) return;
          const a = await r.json();
          if (alive && a.id === user.id) {
            const digits = (v: unknown) => String(v ?? '').replace(/\D/g, '');
            setVerified({
              email:
                !a.app_metadata?.auth01_email_unverified &&
                !!a.email_confirmed_at &&
                !!user.email &&
                String(a.email).toLowerCase() === user.email.toLowerCase(),
              phone:
                !!a.phone_confirmed_at &&
                !!digits(user.phone) &&
                digits(a.phone) === digits(user.phone),
            });
          }
        } catch {
          /* status remains unknown */
        }
      })();
    }
    return () => {
      alive = false;
    };
  }, [section, user?.id, user?.email, user?.phone, getFreshToken]);
  function open(m: typeof modal) {
    setError('');
    setNotice('');
    setName(user?.name ?? '');
    setFile(null);
    setPreview(null);
    setZoom(1);
    setRemove(false);
    setModal(m);
  }
  function close() {
    if (!busy) {
      setModal(null);
      setError('');
      setFile(null);
      setPreview(null);
    }
  }
  async function save() {
    if (!user || busy) return;
    setBusy(true);
    setError('');
    try {
      const token = await getFreshToken();
      if (!token) throw new Error('Session expirée. Reconnecte-toi.');
      let patch: { name?: string; avatar_url?: string | null } = {};
      if (modal === 'name') {
        if (name.trim().length < 2)
          throw new Error('Renseigne au moins deux caractères.');
        patch = { name: name.trim() };
      } else if (modal === 'avatar') {
        if (remove) patch = { avatar_url: null };
        else if (file && preview) {
          const img = new Image();
          img.src = preview;
          await img.decode();
          const side = Math.min(img.naturalWidth, img.naturalHeight) / zoom;
          const canvas = document.createElement('canvas');
          canvas.width = 400;
          canvas.height = 400;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Recadrage indisponible.');
          ctx.drawImage(
            img,
            (img.naturalWidth - side) / 2,
            (img.naturalHeight - side) / 2,
            side,
            side,
            0,
            0,
            400,
            400,
          );
          const blob = await new Promise<Blob>((resolve, reject) =>
            canvas.toBlob(
              (b) => (b ? resolve(b) : reject(new Error('Image invalide.'))),
              'image/webp',
              0.85,
            ),
          );
          const r = await fetch('/api/avatar', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'image/webp',
              'x-user-id': user.id,
            },
            body: blob,
          });
          if (!r.ok) throw new Error('Impossible d’importer la photo.');
          const data = await r.json();
          if (!data.url) throw new Error('Photo non enregistrée.');
          patch = { avatar_url: data.url };
        } else return;
      } else return;
      const response = await axios.patch(
        `${SUPABASE_URL}/rest/v1/profiles?id=eq.${user.id}`,
        patch,
        {
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            Prefer: 'return=representation',
          },
        },
      );
      if (!Array.isArray(response.data) || response.data.length !== 1)
        throw new Error('Modification non confirmée par le serveur.');
      await login(
        token,
        { ...user, ...patch },
        useAuthStore.getState().refreshToken ?? undefined,
      );
      setModal(null);
      setPreview(null);
      setFile(null);
      setNotice('Profil mis à jour.');
    } catch (e) {
      setError(
        axios.isAxiosError(e)
          ? 'Impossible de sauvegarder. Réessaie.'
          : e instanceof Error
            ? e.message
            : 'Impossible de sauvegarder.',
      );
    } finally {
      setBusy(false);
    }
  }
  if (isLoading || !isAuthenticated || !user)
    return (
      <div className="fusion-page fusion-account bg-[var(--ux-paper)] text-ink">
        <PublicHeader />
        <main className="max-w-2xl mx-auto p-6">
          <div className="h-32 bg-[var(--ux-soft)] rounded-2xl animate-pulse" />
        </main>
      </div>
    );
  const initials =
    (user.name ?? '')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((x) => x[0]?.toUpperCase())
      .join('') || 'U';
  const organizer = user.role === 'organizer';
  const contactStatus = (kind: 'email' | 'phone') =>
    !user[kind]
      ? 'Non renseigné'
      : verified?.[kind]
        ? 'Vérifié'
        : verified
          ? 'Non vérifié'
          : 'Vérification non disponible';
  const faq = [
    'Mes billets et réservations',
    'Paiements et remboursements',
    'Événements annulés ou reportés',
    'Mon compte Looga',
  ];
  return (
    <div className="fusion-page fusion-account bg-[var(--ux-paper)] text-ink font-sans">
      <PublicHeader />
      <main className="max-w-2xl w-full min-w-0 mx-auto px-4 sm:px-8 py-8 md:py-12 space-y-6 [overflow-wrap:anywhere]">
        {section && (
          <Link
            href="/profile"
            className="inline-flex items-center gap-2 text-sm text-ink-muted"
          >
            <ArrowLeft className="w-4 h-4" />
            Mon profil
          </Link>
        )}
        <h1 className="font-heading text-2xl min-[360px]:text-3xl font-extrabold">
          {section ? (titles[section] ?? 'Page introuvable') : 'Mon profil'}
        </h1>
        {notice && (
          <p
            role="status"
            className="flex items-center gap-2 text-green-800 text-sm"
          >
            <Check className="w-4 h-4" />
            {notice}
          </p>
        )}
        {!section && (
          <>
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <div className="w-20 h-20 rounded-full overflow-hidden bg-[var(--ux-soft)] flex items-center justify-center text-2xl font-bold">
                  {user.avatar_url ? (
                    <img
                      src={user.avatar_url}
                      alt="Photo de profil"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    initials
                  )}
                </div>
                <button
                  onClick={() => open('avatar')}
                  aria-label="Modifier la photo"
                  className="absolute bottom-0 right-0 rounded-full bg-white border-2 border-[var(--ux-line)] p-2"
                >
                  <Camera className="w-4 h-4" />
                </button>
              </div>
              <div className="min-w-0">
                <p className="font-heading font-bold text-xl break-words">
                  {user.name || 'Mon compte'}
                </p>
              </div>
            </div>
            <div className={`${panel} p-4 space-y-3`}>
              <div className="flex items-center gap-2 font-bold">
                <LayoutDashboard className="text-[var(--ux-brand)] w-5 h-5" />
                {organizer
                  ? 'Ton espace organisateur'
                  : 'Tu organises des événements ?'}
              </div>
              <Note>
                Crée tes événements, vends tes billets et suis tes ventes.
              </Note>
              <Link
                href={organizer ? DASHBOARD_URL : '/organisateur'}
                className={`${primary} flex items-center justify-center gap-2`}
              >
                {organizer ? 'Espace organisateur' : 'Devenir organisateur'}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <Group title="Mon compte">
              <Item
                icon={UserIcon}
                title="Informations personnelles"
                href="/profile/informations"
              />
              <Item
                icon={Ticket}
                title="Réception des billets"
                href="/profile/billets"
              />
              <Item
                icon={Bell}
                title="Notifications"
                href="/profile/notifications"
              />
              <Item
                icon={ShieldCheck}
                title="Sécurité et confidentialité"
                href="/profile/securite"
              />
            </Group>
            <Group title="Assistance">
              <Item
                icon={Headphones}
                title="Centre d’aide"
                href="/profile/aide"
              />
              <Item
                icon={FileText}
                title="Informations légales"
                href="/profile/legal"
              />
            </Group>
            <button
              onClick={() => open('logout')}
              className="w-full rounded-xl border border-[var(--ux-line)] text-[var(--ux-error)] p-3 flex justify-center items-center gap-2 text-sm font-semibold"
            >
              <LogOut className="w-4 h-4" />
              Se déconnecter
            </button>
          </>
        )}
        {section === 'informations' && (
          <Group title="Informations personnelles">
            <Item
              icon={UserIcon}
              title="Nom complet"
              detail={user.name || 'Ajouter un nom'}
              onClick={() => open('name')}
            />
            <Item
              icon={Mail}
              title={user.email || 'Ajouter un e-mail'}
              detail={contactStatus('email')}
              onClick={() => open('email')}
            />
            <Item
              icon={Phone}
              title={user.phone || 'Ajouter un téléphone'}
              detail={contactStatus('phone')}
              onClick={() => open('phone')}
            />
          </Group>
        )}
        {section === 'billets' && (
          <>
            <TicketList />
            <Note>
              Préférences enregistrées sur cet appareil uniquement. L’envoi
              automatique n’est pas encore activé.
            </Note>
            <Group title="Canaux de réception">
              <Toggle
                title="WhatsApp"
                detail={
                  user.phone
                    ? contactStatus('phone')
                    : 'Ajoute un téléphone dans tes informations'
                }
                checked={!!verified?.phone && prefs.whatsapp}
                disabled={!verified?.phone || prefsOwner !== user.id}
                onChange={() => toggle('whatsapp')}
              />
              <Toggle
                title="E-mail"
                detail={
                  user.email
                    ? contactStatus('email')
                    : 'Ajoute un e-mail dans tes informations'
                }
                checked={!!verified?.email && prefs.email}
                disabled={!verified?.email || prefsOwner !== user.id}
                onChange={() => toggle('email')}
              />
            </Group>
            <Link
              href="/profile/informations"
              className="text-[var(--ux-brand)] text-sm block"
            >
              Gérer mes coordonnées
            </Link>
            <Note>Tes billets restent accessibles dans Mes billets.</Note>
            <Link className="text-[var(--ux-brand)] text-sm" href="/tickets">
              Voir mes billets
            </Link>
          </>
        )}
        {section === 'notifications' && (
          <>
            <Note>
              Préférences enregistrées sur cet appareil uniquement. Elles ne
              déclenchent aucun envoi pour le moment.
            </Note>
            <Group title="Notifications">
              <div className="p-4">
                <p className="text-sm font-medium">Mes réservations</p>
                <p className="text-xs text-ink-muted mt-1">
                  Informations essentielles, non promotionnelles.
                </p>
              </div>
              <Toggle
                title="Rappels d’événements"
                detail="Tes prochaines sorties"
                checked={prefs.reminders}
                disabled={prefsOwner !== user.id}
                onChange={() => toggle('reminders')}
              />
              <Toggle
                title="Recommandations"
                detail="Des événements qui pourraient te plaire"
                checked={prefs.recommendations}
                disabled={prefsOwner !== user.id}
                onChange={() => toggle('recommendations')}
              />
              <Toggle
                title="Offres et bons plans"
                detail="Promotions et nouveautés Looga"
                checked={prefs.offers}
                disabled={prefsOwner !== user.id}
                onChange={() => toggle('offers')}
              />
            </Group>
          </>
        )}
        {section === 'securite' && (
          <>
            <Group title="Connexion et sécurité">
              <Item
                icon={ShieldCheck}
                title="Coordonnées du compte"
                href="/profile/informations"
              />
            </Group>
            <Group title="Mes données">
              <Item
                icon={ShieldCheck}
                title="Politique de confidentialité"
                href="/confidentialite"
              />
            </Group>
            <Group title="Gestion du compte">
              <Item
                icon={UserIcon}
                title="Supprimer mon compte"
                href="/profile/suppression"
              />
            </Group>
          </>
        )}
        {section === 'suppression' && (
          <>
            <div className="rounded-xl border border-[var(--ux-line)] bg-rose-50 p-4 space-y-2">
              <p className="font-bold text-[var(--ux-error)]">
                Action irréversible
              </p>
              <Note>
                La suppression peut entraîner la perte d’accès à ton profil, tes
                favoris et tes réservations. Les billets valides et
                remboursements en cours doivent être pris en compte.
              </Note>
            </div>
            <Note>
              La suppression sécurisée en libre-service n’est pas encore
              disponible. Contacte l’assistance pour demander la suppression de
              ton compte.
            </Note>
            <Link href="/contact" className={`${secondary} inline-block`}>
              Contacter l’assistance
            </Link>
          </>
        )}
        {section === 'aide' && (
          <>
            <Link
              href="/aide"
              className="inline-flex items-center gap-2 font-bold text-violet"
            >
              Consulter toute l’aide <ArrowRight size={18} />
            </Link>
            <label className="block">
              <span className="sr-only">Rechercher un thème</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher un thème…"
                className="w-full rounded-xl bg-white border border-[var(--ux-line)] p-3 text-sm"
              />
            </label>
            <Group title="Questions fréquentes">
              {faq
                .filter((x) => x.toLowerCase().includes(query.toLowerCase()))
                .map((x) => (
                  <Item key={x} icon={FileText} title={x} href="/aide" />
                ))}
              {!faq.some((x) =>
                x.toLowerCase().includes(query.toLowerCase()),
              ) && <p className="p-4 text-sm">Aucun thème trouvé.</p>}
            </Group>
            <Group title="Contact">
              <Item
                icon={Mail}
                title="Nous envoyer un e-mail"
                href="mailto:contact@looga-ci.com"
              />
              <Item icon={Headphones} title="Contacter Looga" href="/contact" />
            </Group>
          </>
        )}
        {section === 'legal' && (
          <>
            <Group title="Utilisation de Looga">
              <Item
                icon={FileText}
                title="Conditions générales d’utilisation"
                href="/cgu"
              />
            </Group>
            <Group title="Données et confidentialité">
              <Item
                icon={ShieldCheck}
                title="Politique de confidentialité"
                href="/confidentialite"
              />
            </Group>
            <Note>
              Les autres documents seront ajoutés après validation juridique.
            </Note>
          </>
        )}
        {modal && (
          <Sheet
            title={
              modal === 'name'
                ? 'Modifier le nom'
                : modal === 'avatar'
                  ? 'Photo de profil'
                  : modal === 'logout'
                    ? 'Se déconnecter ?'
                    : modal === 'email'
                      ? 'Adresse e-mail'
                      : 'Téléphone'
            }
            close={close}
            busy={busy || logout.isPending}
          >
            {error && (
              <p role="alert" className="text-red-800 text-sm mb-3">
                {error}
              </p>
            )}
            {modal === 'name' && (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void save();
                }}
              >
                <label className="block text-sm">
                  Nom complet
                  <input
                    autoFocus
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    minLength={2}
                    maxLength={100}
                    className="block w-full mt-2 rounded-xl bg-[var(--ux-paper)] border border-[var(--ux-line)] p-3"
                  />
                </label>
                <button disabled={busy} className={`${primary} w-full`}>
                  {busy ? 'Enregistrement…' : 'Enregistrer'}
                </button>
              </form>
            )}
            {modal === 'avatar' && (
              <div className="space-y-3">
                <div className="w-36 h-36 rounded-full overflow-hidden mx-auto fusion-action flex items-center justify-center text-3xl font-bold">
                  {!remove && (preview || user.avatar_url) ? (
                    <img
                      src={preview || user.avatar_url || ''}
                      alt="Aperçu du recadrage"
                      className="w-full h-full object-cover"
                      style={{ transform: `scale(${preview ? zoom : 1})` }}
                    />
                  ) : (
                    initials
                  )}
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (
                      !['image/jpeg', 'image/png', 'image/webp'].includes(
                        f.type,
                      ) ||
                      f.size > 15 * 1024 * 1024
                    ) {
                      setError(
                        'Choisis une image JPG, PNG ou WebP de 15 Mo maximum.',
                      );
                      return;
                    }
                    setError('');
                    setFile(f);
                    setPreview(URL.createObjectURL(f));
                    setRemove(false);
                    setZoom(1);
                  }}
                />
                <button
                  className={`${secondary} w-full`}
                  disabled={busy}
                  onClick={() => fileRef.current?.click()}
                >
                  Importer une photo
                </button>
                {preview && !remove && (
                  <label className="block text-sm">
                    Zoom du recadrage
                    <input
                      className="block w-full accent-[#FF5C1A]"
                      type="range"
                      min="1"
                      max="3"
                      step="0.05"
                      value={zoom}
                      onChange={(e) => setZoom(Number(e.target.value))}
                    />
                  </label>
                )}
                {user.avatar_url && (
                  <button
                    disabled={busy}
                    className="w-full text-red-800 text-sm p-2"
                    onClick={() => {
                      setRemove(true);
                      setFile(null);
                      setPreview(null);
                    }}
                  >
                    Retirer la photo
                  </button>
                )}
                <button
                  disabled={busy || (!file && !remove)}
                  className={`${primary} w-full`}
                  onClick={() => void save()}
                >
                  {busy ? 'Enregistrement…' : 'Enregistrer'}
                </button>
              </div>
            )}
            {(modal === 'email' || modal === 'phone') && (
              <div className="space-y-4">
                <Note>
                  {modal === 'email'
                    ? user.email || 'Aucun e-mail renseigné'
                    : user.phone || 'Aucun téléphone renseigné'}
                </Note>
                <Note>
                  La modification sécurisée avec code de confirmation n’est pas
                  encore disponible. Contacte l’assistance pour modifier cette
                  coordonnée.
                </Note>
                <Link
                  href="/contact"
                  className={`${secondary} block text-center`}
                >
                  Contacter l’assistance
                </Link>
              </div>
            )}
            {modal === 'logout' && (
              <div className="space-y-3">
                <Note>
                  Tu pourras retrouver tes billets et favoris en te reconnectant
                  à ton compte.
                </Note>
                <button
                  disabled={logout.isPending}
                  className="w-full rounded-xl bg-[var(--ux-error)] text-white p-3 font-bold"
                  onClick={() => {
                    leaving.current = true;
                    logout.mutate();
                  }}
                >
                  {logout.isPending ? 'Déconnexion…' : 'Se déconnecter'}
                </button>
                <button
                  disabled={logout.isPending}
                  className={`${secondary} w-full`}
                  onClick={close}
                >
                  Annuler
                </button>
              </div>
            )}
          </Sheet>
        )}
      </main>
    </div>
  );
}
