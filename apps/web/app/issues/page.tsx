'use client';
import { AppShell, useAccount } from '../../components/app-shell';
import { IssueList } from '../../components/issue-list';
import { CommunityFeed } from '../../components/community-feed';
import { AdminQueue } from '../../components/admin-queue';
export default function IssuesPage() { const { memberships } = useAccount(); const membership = memberships[0]; const admin = membership?.role === 'ADMIN'; return <AppShell active="/issues" title={admin ? 'Issue queue' : membership?.role === 'STAFF' ? 'My tasks' : 'Community issues'}><div className="mb-7"><p className="eyebrow">{membership?.community?.name || 'Community'}</p><h2 className="mt-2 text-3xl font-black">{admin ? 'Keep the queue moving.' : 'Stay close to what matters.'}</h2></div>{membership && (admin ? <AdminQueue communityId={membership.communityId}/> : <><CommunityFeed communityId={membership.communityId}/><IssueList communityId={membership.communityId} assigned={membership.role === 'STAFF'} /></>)}</AppShell>; }
