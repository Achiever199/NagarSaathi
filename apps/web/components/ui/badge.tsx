import type { ReactNode } from 'react';

export function Badge({ children, tone = 'neutral', className = '' }: { children: ReactNode; tone?: 'neutral' | 'green' | 'terra' | 'warning' | 'danger'; className?: string }) {
  const styles = {
    neutral: 'bg-slate-100 text-slate-700',
    green: 'bg-sage text-brand',
    terra: 'bg-orange-50 text-orange-800',
    warning: 'bg-amber-50 text-amber-800',
    danger: 'bg-red-50 text-red-800',
  }[tone];
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold ${styles} ${className}`}>{children}</span>;
}

const statusTone: Record<string, 'neutral' | 'green' | 'terra' | 'warning' | 'danger'> = {
  SUBMITTED: 'neutral', ACCEPTED: 'green', ASSIGNED: 'green', IN_PROGRESS: 'warning',
  PENDING_VERIFICATION: 'terra', RESOLVED: 'green', CANCELLED: 'danger',
};
const statusLabel: Record<string, string> = {
  SUBMITTED: 'Submitted', ACCEPTED: 'Accepted', ASSIGNED: 'Assigned', IN_PROGRESS: 'In progress',
  PENDING_VERIFICATION: 'Awaiting verification', RESOLVED: 'Resolved', CANCELLED: 'Cancelled',
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={statusTone[status] || 'neutral'}>{statusLabel[status] || status.replaceAll('_', ' ')}</Badge>;
}
