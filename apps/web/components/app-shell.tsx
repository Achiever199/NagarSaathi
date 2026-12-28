'use client';
import Link from 'next/link';
import { Bell, ClipboardList, FilePlus2, Home, LogOut, Settings, Users } from 'lucide-react';
import { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, ApiError, Membership, Me } from '../lib/api';
import { useRouter } from 'next/navigation';

export function useAccount() { const me = useQuery({ queryKey: ['me'], queryFn: async () => (await api<{ data: { user: Me }}>('/auth/me')).data.user }); const memberships = useQuery({ queryKey: ['memberships'], queryFn: async () => (await api<{ data: Membership[] }>('/auth/me/memberships')).data }); return { me: me.data, memberships: memberships.data || [], loading: me.isLoading || memberships.isLoading, error: me.error || memberships.error }; }

export function AppShell({ children, title, active }: { children: ReactNode; title?: string; active?: string }) {
  const { me, memberships, loading, error } = useAccount(); const router = useRouter(); const membership = memberships[0]; const role = membership?.role || 'MEMBER';
  if (error && (error instanceof ApiError ? error.status === 401 : true)) { if (typeof window !== 'undefined') router.replace('/login'); return <div className="flex min-h-screen items-center justify-center bg-ivory text-sm text-muted">Redirecting to sign in…</div>; }
  const icon = (href: string, label: string, Icon: typeof Home) => ({ href, label, icon: Icon });
  const links = role === 'ADMIN' ? [icon('/dashboard', 'Control room', Home), icon('/issues', 'Issue queue', ClipboardList), icon('/members', 'Members', Users), icon('/notifications', 'Alerts', Bell), icon('/profile', 'Profile', Settings)]
    : role === 'STAFF' ? [icon('/dashboard', 'Today', Home), icon('/issues', 'My tasks', ClipboardList), icon('/notifications', 'Alerts', Bell), icon('/profile', 'Profile', Settings)]
    : [icon('/dashboard', 'Home', Home), icon('/report', 'Report', FilePlus2), icon('/my-reports', 'My reports', ClipboardList), icon('/issues', 'Community', Users), icon('/notifications', 'Alerts', Bell), icon('/profile', 'Profile', Settings)];
  async function logout() { await api('/auth/logout', { method: 'POST' }); router.replace('/login'); }
  if (loading) return <div className="flex min-h-screen items-center justify-center bg-ivory text-sm text-muted">Loading your NagarSathi workspace…</div>;
  const admin = role === 'ADMIN'; const staff = role === 'STAFF';
  const nav = links.map(({ href, label, icon: Icon }) => <Link key={href} href={`${href}${membership ? `?communityId=${membership.communityId}` : ''}`} className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-3 text-sm font-bold ${admin ? (active === href ? 'bg-white text-brand' : 'text-white/80 hover:bg-white/10') : staff ? (active === href ? 'bg-brand text-white' : 'text-brand hover:bg-sage') : (active === href ? 'bg-brand text-white' : 'text-muted hover:bg-sage')}`}><Icon size={18}/>{label}</Link>);
  const who = <button onClick={logout} className={`flex items-center gap-2 text-sm font-bold ${admin || staff ? 'text-white' : 'text-muted'}`}><LogOut size={18}/> Sign out</button>;
  return <div className={`role-${role} min-h-screen bg-ivory`}>
    {admin && <aside className="bg-brand p-4 lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-60 lg:flex-col"><p className="text-xl font-black text-white">NagarSathi <span className="text-xs font-bold uppercase opacity-70">Admin</span></p><nav className="mt-4 flex gap-1 overflow-x-auto lg:flex-1 lg:flex-col">{nav}</nav><p className="mb-3 mt-3 text-xs text-white/70">{me?.email}</p>{who}</aside>}
    {staff && <header className="bg-brand px-4 py-3"><div className="mx-auto flex max-w-5xl items-center justify-between"><p className="font-black text-white">NagarSathi · Field Staff<span className="block text-xs font-normal opacity-80">{me?.name}</span></p>{who}</div></header>}
    {staff && <nav className="flex justify-center gap-2 overflow-x-auto border-b border-sage bg-white p-2">{nav}</nav>}
    {!admin && !staff && <header className="border-b border-sage bg-white px-4 py-3"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3"><p className="text-xl font-black text-brand">Nagar<span className="text-terra">Sathi</span></p><nav className="order-3 flex w-full gap-1 overflow-x-auto lg:order-2 lg:w-auto">{nav}</nav><div className="lg:order-3">{who}</div></div></header>}
    <div className={admin ? 'lg:pl-60' : ''}><main className={`mx-auto px-4 py-7 md:px-8 ${staff ? 'max-w-5xl' : admin ? 'max-w-7xl' : 'max-w-6xl'}`}><p className="text-xs font-bold uppercase tracking-wider text-muted">{membership?.community?.name || 'Your community'}</p><h1 className="mb-5 text-lg font-black text-ink">{title || 'Workspace'}</h1>{children}</main></div>
  </div>;
}
