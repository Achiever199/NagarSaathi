'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Camera, ClipboardList } from 'lucide-react';
import { AppShell, useAccount } from '../../components/app-shell';
import { AdminOverview } from '../../components/admin-overview';
import { AdminInsights, Escalated } from '../../components/extras';
import { api } from '../../lib/api';
import { StatusBadge } from '../../components/ui/badge';

export default function DashboardPage() {
  const { memberships } = useAccount(); const communityId = memberships[0]?.communityId; const role = memberships[0]?.role;
  const issues = useQuery({ queryKey: ['dashboard-issues', communityId, role], enabled: Boolean(communityId), queryFn: async () => (await api<{ data: any[] }>(`/communities/${communityId}/issues?${role === 'STAFF' ? 'assignedToMe=true' : role === 'MEMBER' ? 'mine=true' : ''}`)).data });
  const all = issues.data || []; const open = all.filter((item) => !['RESOLVED', 'CANCELLED'].includes(item.status));
  const list = (items: any[], empty: string) => <div className="space-y-3">{items.length ? items.map((item) => <Link key={item.id} href={`/issues/${item.id}?communityId=${communityId}`} className="card flex items-center justify-between gap-3 p-4"><span className="min-w-0"><span className="block text-xs font-bold text-muted">{item.ref}{item.priority ? ` · ${item.priority}` : ''}</span><span className="block truncate font-bold text-ink">{item.title}</span></span><StatusBadge status={item.status}/></Link>) : <p className="card p-6 text-center text-muted">{issues.isLoading ? 'Loading…' : empty}</p>}</div>;
  return <AppShell active="/dashboard" title={role === 'ADMIN' ? 'Control room' : role === 'STAFF' ? 'Today’s work' : 'Home'}>
    {role === 'ADMIN' && communityId && <><Escalated communityId={communityId}/><AdminOverview communityId={communityId}/><AdminInsights communityId={communityId}/></>}
    {role === 'STAFF' && <><div className="mb-6 flex items-center gap-4 rounded-2xl bg-brand p-6 text-white"><ClipboardList size={36}/><div><p className="text-4xl font-black">{open.length}</p><p className="font-bold">tasks waiting for you</p></div></div>{list(open, 'No tasks assigned to you.')}</>}
    {role === 'MEMBER' && <><Link href={`/report?communityId=${communityId}`} className="mb-6 block rounded-3xl bg-brand p-10 text-center text-white"><Camera size={48} className="mx-auto"/><span className="mt-3 block text-3xl font-black">Report a problem</span><span className="block opacity-80">Take a photo and tell us where it is</span></Link><h2 className="mb-3 font-bold text-ink">My reports</h2>{list(all, 'You have not reported anything yet.')}</>}
  </AppShell>;
}
