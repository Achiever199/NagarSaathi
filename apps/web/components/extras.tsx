'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

const Tag = ({ ok }: { ok: boolean }) => <span className={`rounded-full px-2 py-1 text-xs font-bold ${ok ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{ok ? 'Email verified' : 'Unverified'}</span>;

export function ContactSetup() {
  const client = useQueryClient(); const [phone, setPhone] = useState(''); const [code, setCode] = useState(''); const [sent, setSent] = useState(false); const [message, setMessage] = useState('');
  const me = useQuery({ queryKey: ['contact'], queryFn: async () => (await api<{ data: any }>('/contact/me')).data });
  async function post(path: string, body: object, done: () => void) { setMessage(''); try { await api(path, { method: 'POST', body: JSON.stringify(body) }); done(); await client.invalidateQueries(); } catch (reason) { setMessage((reason as Error).message); } }
  return <div className="card mt-5 space-y-3 p-5"><h2 className="font-bold">Mobile number <Tag ok={Boolean(me.data?.verified)}/></h2>{me.data?.phone && <p className="text-sm">{me.data.phone}</p>}
    <input className="field" aria-label="Mobile number" placeholder="10-digit mobile number" value={phone} onChange={(e) => setPhone(e.target.value)}/>
    <button type="button" className="btn-primary" onClick={() => post('/contact/code', { phone }, () => { setSent(true); setMessage('Code sent to your email.'); })}>Send email code</button>
    {sent && <><input className="field" aria-label="Email code" placeholder="6-digit code" value={code} onChange={(e) => setCode(e.target.value)}/><button type="button" className="btn-primary" onClick={() => post('/contact/verify', { code }, () => { setSent(false); setMessage('Verified.'); })}>Verify</button></>}
    {message && <p className="text-sm" role="status">{message}</p>}</div>;
}

export function ContactCard({ base }: { base: string }) {
  const query = useQuery({ queryKey: ['staff-contact', base], refetchInterval: 15000, queryFn: async () => (await api<{ data: any }>(`${base}/contact`)).data });
  const staff = query.data; if (!staff) return null;
  return <div className="card space-y-3 p-5"><h2 className="font-bold">Your staff member</h2><p>{staff.name} <Tag ok={staff.staffVerified}/></p>
    {!staff.youVerified ? <><p className="text-sm text-muted">Verify your own number to see theirs.</p><ContactSetup/></> : staff.phone ? <a className="btn-primary w-full" href={`tel:${staff.phone}`}>Call {staff.phone}</a> : <p className="text-sm text-muted">No number added yet.</p>}</div>;
}

export function RatingCard({ base }: { base: string }) {
  const client = useQueryClient(); const [error, setError] = useState('');
  const query = useQuery({ queryKey: ['rating', base], refetchInterval: 5000, queryFn: async () => (await api<{ data: any }>(`${base}/rating`)).data });
  if (!query.data?.canRate) return null;
  async function rate(stars: number) { try { await api(`${base}/rating`, { method: 'POST', body: JSON.stringify({ stars }) }); await client.invalidateQueries({ queryKey: ['rating', base] }); } catch (reason) { setError((reason as Error).message); } }
  return <div className="card p-5"><h2 className="font-bold">Rate the work</h2><div className="mt-2 flex gap-1">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-label={`${n} stars`} className="text-3xl text-amber-500" onClick={() => rate(n)}>{n <= query.data.stars ? '★' : '☆'}</button>)}</div>{error && <p className="text-sm text-red-700">{error}</p>}</div>;
}

const ZOOM = 14;
const project = (lat: number, lng: number) => { const size = 256 * 2 ** ZOOM; const s = Math.sin((lat * Math.PI) / 180); return { x: ((lng + 180) / 360) * size, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size }; };

export function AdminInsights({ communityId }: { communityId: string }) {
  const [focus, setFocus] = useState(0);
  const query = useQuery({ queryKey: ['insights', communityId], queryFn: async () => (await api<{ data: any }>(`/communities/${communityId}/admin/insights`)).data });
  const data = query.data; if (!data) return null;
  const at = data.points[focus]; const centre = at && project(at.lat, at.lng);
  const tiles = centre ? [-2, -1, 0, 1, 2].flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: Math.floor(centre.x / 256) + dx, y: Math.floor(centre.y / 256) + dy }))) : [];
  return <div className="mt-6 space-y-6"><div className="card p-5"><h2 className="font-bold">Map of open issues</h2>
    {centre ? <div className="relative mt-3 h-80 overflow-hidden rounded-xl bg-slate-200">{tiles.map((t) => <img key={`${t.x}-${t.y}`} alt="" referrerPolicy="strict-origin-when-cross-origin" src={`https://tile.openstreetmap.org/${ZOOM}/${t.x}/${t.y}.png`} className="absolute h-64 w-64 max-w-none" style={{ left: `calc(50% + ${t.x * 256 - centre.x}px)`, top: `calc(50% + ${t.y * 256 - centre.y}px)` }}/>)}
      {data.points.map((p: any) => { const q = project(p.lat, p.lng); return <Link key={p.id} title={p.title} aria-label={p.title} href={`/issues/${p.id}?communityId=${communityId}`} className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-red-600" style={{ left: `calc(50% + ${q.x - centre.x}px)`, top: `calc(50% + ${q.y - centre.y}px)` }}/>; })}
      <span className="absolute bottom-0 right-0 bg-white/90 px-2 text-xs">© OpenStreetMap contributors</span></div> : <p className="mt-2 text-sm text-muted">No open issue has a GPS location yet.</p>}
    <div className="mt-3 flex flex-wrap gap-2">{data.points.map((p: any, i: number) => <button key={p.id} type="button" className="btn-secondary" onClick={() => setFocus(i)}>{p.title}</button>)}</div>
    {data.withoutGps > 0 && <p className="mt-2 text-xs text-muted">{data.withoutGps} open issue(s) have no GPS and are not on the map.</p>}</div>
    <div className="card overflow-x-auto p-5"><h2 className="font-bold">Staff performance</h2><table className="mt-3 w-full text-left text-sm"><thead><tr className="text-xs uppercase text-muted"><th className="p-2">Staff</th><th className="p-2">Rating</th><th className="p-2">Resolved</th><th className="p-2">Open</th><th className="p-2">Performance</th></tr></thead>
      <tbody>{data.staff.map((r: any) => { const [label, tone] = r.count < 3 ? ['Too few ratings', 'bg-slate-100 text-slate-600'] : r.average >= 4 ? ['Doing well', 'bg-emerald-100 text-emerald-800'] : r.average >= 3 ? ['Average', 'bg-amber-100 text-amber-800'] : ['Needs attention', 'bg-red-100 text-red-800']; return <tr key={r.id} className="border-t border-sage"><td className="p-2 font-bold">{r.name}<span className="block text-xs font-normal text-muted">{r.email}</span></td><td className="p-2">{r.count ? `★ ${r.average.toFixed(1)} (${r.count})` : 'Not rated'}</td><td className="p-2">{r.resolved}</td><td className="p-2">{r.open}</td><td className="p-2"><span className={`rounded-full px-2 py-1 text-xs font-bold ${tone}`}>{label}</span></td></tr>; })}</tbody></table>
      <p className="mt-2 text-xs text-muted">A performance label appears after 3 ratings.</p></div></div>;
}

export function PriorityPanel({ issue, act, pending }: { issue: any; act: (action: string, extra?: any) => void; pending: boolean }) {
  const [priority, setPriority] = useState(issue.priority || 'MEDIUM'); const accepting = issue.allowedActions.includes('accept');
  return <div className="card space-y-3 p-5"><h2 className="font-bold">Priority</h2>
    <select className="field" aria-label="Priority" value={priority} onChange={(e) => setPriority(e.target.value)}><option value="URGENT">Urgent: due in 24 hours</option><option value="HIGH">High: due in 3 days</option><option value="MEDIUM">Medium: due in 7 days</option><option value="LOW">Low: due in 14 days</option></select>
    <button type="button" className="btn-primary w-full" disabled={pending || (!accepting && priority === issue.priority)} onClick={() => act(accepting ? 'accept' : 'set_priority', { priority })}>{accepting ? 'Accept report' : 'Update priority'}</button></div>;
}

export function Escalated({ communityId }: { communityId: string }) {
  const query = useQuery({ queryKey: ['escalated', communityId], refetchInterval: 30000, queryFn: async () => (await api<{ data: any[] }>(`/communities/${communityId}/issues?overdue=true`)).data });
  const items = [...(query.data || [])].sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());
  if (!items.length) return null;
  return <div className="mb-6 rounded-2xl border-2 border-red-600 bg-red-50 p-5" role="alert"><h2 className="font-black text-red-800">Escalated: overdue issues ({items.length})</h2>
    {items.map((item) => <Link key={item.id} href={`/issues/${item.id}?communityId=${communityId}`} className="mt-3 flex justify-between gap-3 rounded-xl bg-white p-3 text-sm"><span className="font-bold text-ink">{item.ref} · {item.title}</span><span className="shrink-0 font-bold text-red-700">{item.priority} · {Math.max(1, Math.ceil((Date.now() - new Date(item.dueAt).getTime()) / 3600000))}h late</span></Link>)}</div>;
}
