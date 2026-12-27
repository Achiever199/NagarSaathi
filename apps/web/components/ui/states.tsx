import type { ReactNode } from 'react';

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center"><p className="font-bold text-ink">{title}</p><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">{description}</p>{action && <div className="mt-5">{action}</div>}</div>;
}

export function ErrorState({ title = 'Something went wrong', description = 'Please try again.' }: { title?: string; description?: string }) {
  return <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800" role="alert"><p className="font-bold">{title}</p><p className="mt-1">{description}</p></div>;
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-xl bg-sage/70 ${className}`} />;
}
