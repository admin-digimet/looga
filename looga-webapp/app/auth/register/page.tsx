'use client';
import { safeRedirect } from '@/lib/experience/safeRedirect';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { useRegister } from '@/hooks/useAuth';
import type { AxiosError } from 'axios';

type FormField = 'name' | 'email' | 'phone' | 'password' | 'password_confirmation';

const inputClass =
  'w-full rounded-2xl border border-[var(--ux-line)] bg-white px-4 py-3.5 text-sm text-ink placeholder:text-ink-muted outline-none transition focus:border-[var(--ux-line)] focus:ring-1 focus:ring-[#ff791f]';

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const target = searchParams.get('redirect');
  const redirect = target ? safeRedirect(target) : null;
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    password_confirmation: '',
    phone: '',
  });

  const registerMutation = useRegister({ onSuccess: () => router.push(redirect ?? '/') });

  const getErrorMessage = (error: unknown): string => {
    const axiosError = error as AxiosError<{ errors?: Record<string, string[]>; message?: string }>;
    const status = axiosError?.response?.status;
    if (status === 422) {
      const errors = axiosError.response?.data?.errors;
      if (errors) return Object.values(errors).flat().join(' ');
      return axiosError.response?.data?.message ?? 'Données invalides.';
    }
    if (!axiosError?.response) return 'Impossible de se connecter. Vérifiez votre connexion internet.';
    return 'Une erreur est survenue. Veuillez réessayer.';
  };

  const update = (field: FormField) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValidationError('');
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setValidationError('');
    if (form.password !== form.password_confirmation) {
      setValidationError('Les mots de passe ne correspondent pas.');
      return;
    }
    registerMutation.mutate({
      name: form.name,
      email: form.email,
      password: form.password,
      password_confirmation: form.password_confirmation,
      phone: form.phone || undefined,
    });
  };

  return (
    <div className="fusion-panel w-full max-w-[31rem] p-5 sm:p-9">
      <div className="mb-7 text-center">
        <Link href="/" className="inline-block text-[29px] font-extrabold tracking-[-1.5px] text-[#FF5C1A]">
          looga.
        </Link>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-ink sm:text-[30px]">
          Bienvenue à Babi.
        </h1>
        <p className="mt-2 text-sm text-ink-muted">Crée ton compte. La ville n&apos;attend que toi.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="register-name" className="mb-2 block text-sm font-semibold text-ink">Nom complet</label>
          <input id="register-name" autoComplete="name" type="text" required value={form.name} onChange={update('name')} className={inputClass} placeholder="Ton nom et prénom" />
        </div>

        <div>
          <label htmlFor="register-email" className="mb-2 block text-sm font-semibold text-ink">Adresse e-mail</label>
          <input id="register-email" autoComplete="email" type="email" required value={form.email} onChange={update('email')} className={inputClass} placeholder="exemple@email.com" />
        </div>

        <div>
          <label htmlFor="register-phone" className="mb-2 block text-sm font-semibold text-ink">
            Téléphone <span className="font-normal text-ink-muted">(optionnel)</span>
          </label>
          <input id="register-phone" autoComplete="tel" type="tel" value={form.phone} onChange={update('phone')} className={inputClass} placeholder="+225 07 00 00 00 00" />
        </div>

        <div>
          <label htmlFor="register-password" className="mb-2 block text-sm font-semibold text-ink">Mot de passe</label>
          <div className="relative">
            <input id="register-password" autoComplete="new-password" type={showPassword ? 'text' : 'password'} required minLength={8} value={form.password} onChange={update('password')} className={`${inputClass} pr-12`} placeholder="8 caractères minimum" />
            <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} className="absolute inset-y-0 right-3 flex items-center text-ink-muted transition hover:text-violet">
              {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="register-confirmation" className="mb-2 block text-sm font-semibold text-ink">Confirmer le mot de passe</label>
          <div className="relative">
            <input id="register-confirmation" autoComplete="new-password" type={showConfirmation ? 'text' : 'password'} required minLength={8} value={form.password_confirmation} onChange={update('password_confirmation')} className={`${inputClass} pr-12`} placeholder="Confirme ton mot de passe" />
            <button type="button" onClick={() => setShowConfirmation((v) => !v)} aria-label={showConfirmation ? 'Masquer la confirmation' : 'Afficher la confirmation'} className="absolute inset-y-0 right-3 flex items-center text-ink-muted transition hover:text-violet">
              {showConfirmation ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
        </div>

        {(validationError || registerMutation.isError) && (
          <div role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-800">
            {validationError || getErrorMessage(registerMutation.error)}
          </div>
        )}

        <button type="submit" disabled={registerMutation.isPending} className="w-full rounded-2xl fusion-action px-4 py-4 text-base font-bold text-ink transition hover:bg-[var(--ux-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff791f] disabled:cursor-not-allowed disabled:opacity-60">
          {registerMutation.isPending ? 'Création du compte…' : 'Créer mon compte'}
        </button>
        <p className="text-center text-sm text-ink-muted">
          Déjà dans la famille ?{' '}
          <Link href={redirect ? `/auth/login?redirect=${encodeURIComponent(redirect)}` : '/auth/login'} className="font-semibold text-[var(--ux-brand)] hover:underline">Se connecter</Link>
        </p>
      </form>

      <p className="mt-5 text-center">
        <Link href="/" className="text-sm text-ink-muted transition hover:text-violet">← Retour à l&apos;accueil</Link>
      </p>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <main className="fusion-page fusion-auth">
      <Suspense fallback={<div className="text-sm text-ink-muted">Chargement…</div>}>
        <RegisterForm />
      </Suspense>
    </main>
  );
}
