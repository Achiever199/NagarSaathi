'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

type Mode = 'login' | 'register' | 'forgot' | 'reset' | 'verify';

export function AuthForm({ mode, token }: { mode: Mode; token?: string }) {
  const router = useRouter();
  const [urlToken, setUrlToken] = useState(token);
  const [role, setRole] = useState<'MEMBER' | 'STAFF' | 'ADMIN'>();
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
    if (!token && (mode === 'verify' || mode === 'reset')) {
      setUrlToken(new URLSearchParams(window.location.search).get('token') || undefined);
    }
  }, [mode, token]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(''); setMessage(''); setLoading(true);
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    const body = mode === 'verify' ? { token: urlToken || values.token } : mode === 'reset' ? { token: urlToken || values.token, password: values.password } : mode === 'forgot' ? { email: values.email } : mode === 'register' ? { name: values.name, email: values.email, password: values.password, adult: values.adult === 'on', consentVersion: 'v3' } : { email: values.email, password: values.password };
    const endpoint = mode === 'verify' ? '/api/v1/auth/verify' : `/api/v1/auth/${mode === 'reset' ? 'reset' : mode}`;
    try {
      const response = await fetch(endpoint, { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error?.message || 'Request failed.');
      if (mode === 'login') {
        const mine = await fetch('/api/v1/auth/me/memberships', { credentials: 'include' }).then((r) => r.json());
        const actual = mine?.data?.[0]?.role || 'MEMBER';
        if (actual !== role) { await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' }); throw new Error(`This account is not ${role === 'MEMBER' ? 'a resident' : role === 'STAFF' ? 'a staff' : 'an administrator'} account.`); }
        router.push('/dashboard');
      } else if (mode === 'verify') { setMessage('Email verified. You can now sign in.'); router.push('/login'); } else if (mode === 'register') setMessage('Check your email for a verification link.'); else if (mode === 'forgot') setMessage('If the account exists, a reset link has been sent.'); else if (mode === 'reset') { setMessage('Password reset. You can now sign in.'); router.push('/login'); }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Request failed.'); } finally { setLoading(false); }
  }

  const labels: Record<Mode, string> = { login: 'Sign in', register: 'Create account', forgot: 'Send reset link', reset: 'Set new password', verify: 'Verify email' };
  const roles = [['MEMBER', 'Resident', 'Report and track issues'], ['STAFF', 'Staff', 'Work on assigned issues'], ['ADMIN', 'Administrator', 'Review, assign and verify']] as const;
  if (mode === 'login' && !role) return <div className="mx-auto w-full max-w-md space-y-3 rounded-3xl border border-sage bg-white p-8 shadow-soft"><h1 className="text-2xl font-black text-brand">How do you want to sign in?</h1>{roles.map(([key, label, hint]) => <button key={key} type="button" className="block w-full rounded-2xl border border-sage p-4 text-left hover:bg-sage" onClick={() => setRole(key)}><span className="block font-black text-ink">{label}</span><span className="text-sm text-muted">{hint}</span></button>)}</div>;
  return <form onSubmit={submit} data-auth-ready={hydrated ? 'true' : 'false'} className="mx-auto w-full max-w-md space-y-5 rounded-3xl border border-sage bg-white p-8 shadow-soft"><div><p className="eyebrow">NagarSathi access</p>{mode === 'login' && <button type="button" className="text-sm text-brand underline" onClick={() => { setRole(undefined); setError(''); }}>Change role</button>}<h1 className="mt-2 text-3xl font-black tracking-tight text-brand">{labels[mode]}</h1><p className="mt-2 text-sm leading-6 text-muted">A secure workspace for residents and community teams.</p></div>{mode === 'register' && <label className="block text-sm font-bold text-ink">Name<input required name="name" minLength={2} maxLength={80} className="field" /></label>}{mode !== 'verify' && <label className="block text-sm font-bold text-ink">Email<input required name="email" type="email" className="field" /></label>}{(mode === 'login' || mode === 'register' || mode === 'reset') && <label className="block text-sm font-bold text-ink">Password<input required name="password" type="password" minLength={10} className="field" /></label>}{mode === 'register' && <label className="flex gap-2 text-sm text-muted"><input required name="adult" type="checkbox" className="mt-0.5 accent-brand" /> I confirm that I am 18 or older.</label>}{mode === 'verify' && <p className="rounded-xl bg-sage p-3 text-sm leading-6 text-brand">Confirm your email address explicitly to activate your account.</p>}{error && <p className="rounded-xl bg-red-50 p-3 text-sm text-danger" role="alert">{error}</p>}{message && <p className="rounded-xl bg-sage p-3 text-sm text-brand" role="status">{message}</p>}<button disabled={!hydrated || loading} className="btn-primary w-full">{loading ? 'Working…' : labels[mode]}</button></form>;
}
