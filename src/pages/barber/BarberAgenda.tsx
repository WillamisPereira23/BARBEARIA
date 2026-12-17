import { useMemo, useState } from 'react';
import { addDays, isSameDay, startOfWeek } from 'date-fns';
import { CalendarX2, ChevronLeft, ChevronRight, Crown } from 'lucide-react';
import { PageHeader } from '@/components/layout/DashboardLayout';
import { AppointmentDetails } from '@/components/booking/AppointmentDetails';
import { Button } from '@/components/ui/Button';
import { EmptyState, SkeletonList } from '@/components/ui/Feedback';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { StatCard } from '@/components/ui/StatCard';
import { useAuth } from '@/hooks/useAuth';
import { useAppointments } from '@/hooks/useAppointments';
import { fmtDate, fmtTime, money, WEEKDAYS_SHORT } from '@/lib/format';
import { endOfDayLocal, startOfDayLocal } from '@/lib/time';
import { cn } from '@/lib/cn';
import { CalendarCheck, CircleDollarSign, Users } from 'lucide-react';
import type { Appointment } from '@/types/database';

const statusBar: Record<string, string> = {
  agendado: 'bg-sky-400',
  em_atendimento: 'bg-gold',
  concluido: 'bg-emerald-400',
  no_show: 'bg-red-400',
  cancelado: 'bg-zinc-600',
};

export default function BarberAgenda() {
  const { user } = useAuth();
  const [view, setView] = useState<'dia' | 'semana'>('dia');
  const [date, setDate] = useState(() => startOfDayLocal(new Date()));
  const [openId, setOpenId] = useState<string | null>(null);

  const range = useMemo(() => {
    if (view === 'dia') return { from: startOfDayLocal(date), to: endOfDayLocal(date) };
    const s = startOfWeek(date, { weekStartsOn: 1 });
    return { from: s, to: endOfDayLocal(addDays(s, 6)) };
  }, [date, view]);

  const { data, loading, refetch } = useAppointments({ barberId: user?.id, from: range.from, to: range.to, realtime: true }, !!user);
  const appts = (data ?? []).filter((a) => a.status !== 'cancelado');
  const selected = data?.find((a) => a.id === openId) ?? null;

  const today = appts.filter((a) => isSameDay(new Date(a.starts_at), date));
  const done = today.filter((a) => a.status === 'concluido');
  const commission = done.reduce((n, a) => n + (a.items ?? []).reduce((m, i) => m + Number(i.commission_value), 0), 0);

  const shift = (n: number) => setDate((d) => addDays(d, view === 'dia' ? n : n * 7));

  return (
    <>
      <PageHeader
        title="Minha agenda"
        description={view === 'dia' ? fmtDate(date, "EEEE, dd 'de' MMMM") : `Semana de ${fmtDate(range.from, 'dd/MM')} a ${fmtDate(range.to, 'dd/MM')}`}
        actions={
          <>
            <div className="inline-flex rounded-xl border border-white/10 bg-ink-700 p-1">
              {(['dia', 'semana'] as const).map((v) => (
                <button key={v} onClick={() => setView(v)} className={cn('rounded-lg px-3 py-1.5 text-sm capitalize', view === v ? 'bg-gold font-semibold text-ink' : 'text-zinc-400')}>
                  {v}
                </button>
              ))}
            </div>
            <Button variant="secondary" size="icon" onClick={() => shift(-1)} aria-label="Anterior"><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="secondary" onClick={() => setDate(startOfDayLocal(new Date()))}>Hoje</Button>
            <Button variant="secondary" size="icon" onClick={() => shift(1)} aria-label="Próximo"><ChevronRight className="h-4 w-4" /></Button>
          </>
        }
      />

      {view === 'dia' && (
        <div className="mb-6 grid grid-cols-3 gap-3">
          <StatCard label="Atendimentos" value={String(today.length)} icon={Users} loading={loading && !data} />
          <StatCard label="Concluídos" value={String(done.length)} icon={CalendarCheck} loading={loading && !data} />
          <StatCard label="Comissão do dia" value={money(commission)} icon={CircleDollarSign} loading={loading && !data} />
        </div>
      )}

      {loading && !data ? (
        <SkeletonList rows={4} />
      ) : view === 'dia' ? (
        today.length === 0 ? (
          <EmptyState icon={CalendarX2} title="Agenda livre" description="Nenhum atendimento para este dia." />
        ) : (
          <ol className="relative space-y-3 border-l border-white/10 pl-6">
            {today.map((a) => (
              <TimelineItem key={a.id} a={a} onClick={() => setOpenId(a.id)} />
            ))}
          </ol>
        )
      ) : (
        <div className="scrollbar-thin grid gap-3 overflow-x-auto md:grid-cols-7">
          {Array.from({ length: 7 }).map((_, i) => {
            const d = addDays(range.from, i);
            const list = appts.filter((a) => isSameDay(new Date(a.starts_at), d));
            return (
              <div key={i} className="card min-w-[160px] p-3">
                <button onClick={() => { setDate(startOfDayLocal(d)); setView('dia'); }} className="mb-3 w-full text-left">
                  <p className="text-xs uppercase text-zinc-500">{WEEKDAYS_SHORT[d.getDay()]}</p>
                  <p className={cn('text-lg font-bold', isSameDay(d, new Date()) && 'text-gold')}>{d.getDate()}</p>
                </button>
                <div className="space-y-1.5">
                  {list.length === 0 && <p className="text-xs text-zinc-600">Livre</p>}
                  {list.map((a) => (
                    <button key={a.id} onClick={() => setOpenId(a.id)} className="flex w-full items-center gap-2 rounded-lg bg-ink-800 px-2 py-1.5 text-left text-xs hover:bg-ink-600">
                      <span className={cn('h-2 w-2 shrink-0 rounded-full', statusBar[a.status])} />
                      <span className="tabular-nums text-zinc-400">{fmtTime(a.starts_at)}</span>
                      <span className="truncate">{a.client_name.split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AppointmentDetails key={selected?.id ?? "none"} appointment={selected} onClose={() => setOpenId(null)} onChanged={refetch} />
    </>
  );
}

function TimelineItem({ a, onClick }: { a: Appointment; onClick: () => void }) {
  const now = Date.now();
  const isNow = new Date(a.starts_at).getTime() <= now && new Date(a.ends_at).getTime() > now;
  return (
    <li className="relative">
      <span className={cn('absolute -left-[31px] top-5 h-3 w-3 rounded-full ring-4 ring-ink', statusBar[a.status], isNow && 'animate-pulse')} />
      <button onClick={onClick} className={cn('card flex w-full flex-wrap items-center gap-4 p-4 text-left transition hover:border-gold/30', isNow && 'border-gold/40')}>
        <div className="w-16 shrink-0">
          <p className="text-lg font-bold tabular-nums">{fmtTime(a.starts_at)}</p>
          <p className="text-xs tabular-nums text-zinc-500">{fmtTime(a.ends_at)}</p>
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-semibold">
            {a.client_name}
            {a.is_priority && <Crown className="h-4 w-4 text-gold" aria-label="VIP" />}
          </p>
          <p className="truncate text-sm text-zinc-400">{a.items?.map((i) => i.name).join(' + ')}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold tabular-nums">{money(a.total_price)}</span>
          <StatusBadge status={a.status} />
        </div>
      </button>
    </li>
  );
}
