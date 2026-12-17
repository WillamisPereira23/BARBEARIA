import type { LucideIcon } from 'lucide-react';
import { Skeleton } from './Feedback';

export function StatCard({ label, value, hint, icon: Icon, loading }: { label: string; value: string; hint?: string; icon: LucideIcon; loading?: boolean }) {
  return (
    <div className="card p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">{label}</span>
        <Icon className="h-4 w-4 text-gold" aria-hidden />
      </div>
      {loading ? <Skeleton className="mt-3 h-8 w-28" /> : <p className="mt-2 text-2xl font-bold tabular-nums text-zinc-50 sm:text-3xl">{value}</p>}
      {hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}
