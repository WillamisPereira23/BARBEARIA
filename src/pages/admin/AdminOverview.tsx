import { useMemo } from 'react';
import { format, startOfMonth, startOfWeek, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Ban, CalendarCheck, CircleDollarSign, Gauge, PackageX, Receipt, TrendingUp, Wallet } from 'lucide-react';
import { PageHeader } from '@/components/layout/DashboardLayout';
import { StackedBarChart } from '@/components/charts/StackedBarChart';
import { Skeleton } from '@/components/ui/Feedback';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppointments } from '@/hooks/useAppointments';
import { useBarberSchedules, useProducts, useStaff } from '@/hooks/useShopData';
import { unwrap, useQuery } from '@/hooks/useQuery';
import { supabase } from '@/lib/supabase';
import { fmtTime, money } from '@/lib/format';
import { endOfDayLocal, startOfDayLocal, toMinutes } from '@/lib/time';
import type { Transaction } from '@/types/database';

// Paleta validada (dark, superfície #181B20): ouro / azul / água
const SERIES = [
  { key: 'servico', label: 'Serviços', color: '#b8922a' },
  { key: 'produto', label: 'Produtos', color: '#338ced' },
  { key: 'assinatura', label: 'Assinaturas VIP', color: '#00a888' },
];

export default function AdminOverview() {
  const now = useMemo(() => new Date(), []);
  const sixMonthsAgo = useMemo(() => startOfMonth(subMonths(now, 5)), [now]);
  const monthStart = useMemo(() => startOfMonth(now), [now]);
  const todayStart = useMemo(() => startOfDayLocal(now), [now]);
  const todayEnd = useMemo(() => endOfDayLocal(now), [now]);

  const tx = useQuery(
    async () =>
      unwrap<Transaction[]>(
        await supabase.from('transactions').select('*').eq('type', 'entrada').gte('occurred_at', sixMonthsAgo.toISOString()).limit(10000),
      ),
    [sixMonthsAgo.getTime()],
  );
  const monthAppts = useAppointments({ from: monthStart, to: todayEnd, realtime: true });
  const todayAppts = useAppointments({ from: todayStart, to: todayEnd, realtime: true });
  const staff = useStaff();
  const schedules = useBarberSchedules();
  const products = useProducts();

  const kpi = useMemo(() => {
    const t = tx.data ?? [];
    const sumSince = (d: Date) => t.filter((x) => new Date(x.occurred_at) >= d).reduce((n, x) => n + Number(x.amount), 0);
    const weekStart = startOfWeek(now, { weekStartsOn: 1 });

    const m = monthAppts.data ?? [];
    const concluded = m.filter((a) => a.status === 'concluido');
    const lost = m.filter((a) => a.status === 'cancelado' || a.status === 'no_show').length;
    const serviceProductRevenue = t
      .filter((x) => new Date(x.occurred_at) >= monthStart && x.category !== 'assinatura')
      .reduce((n, x) => n + Number(x.amount), 0);

    // Ocupação de hoje = minutos agendados / minutos de jornada (sem almoço) dos profissionais ativos
    const wd = now.getDay();
    const capacity = (schedules.data ?? [])
      .filter((s) => s.weekday === wd && !s.is_day_off && staff.data?.some((p) => p.id === s.barber_id))
      .reduce((n, s) => {
        const lunch = s.lunch_start && s.lunch_end ? toMinutes(s.lunch_end)! - toMinutes(s.lunch_start)! : 0;
        return n + toMinutes(s.end_time)! - toMinutes(s.start_time)! - lunch;
      }, 0);
    const booked = (todayAppts.data ?? []).filter((a) => !['cancelado', 'no_show'].includes(a.status)).reduce((n, a) => n + a.total_duration, 0);

    return {
      today: sumSince(todayStart),
      week: sumSince(weekStart),
      month: sumSince(monthStart),
      ticket: concluded.length ? serviceProductRevenue / concluded.length : 0,
      occupancy: capacity ? Math.min(booked / capacity, 1) : 0,
      lossRate: m.length ? lost / m.length : 0,
      concluded: concluded.length,
    };
  }, [tx.data, monthAppts.data, todayAppts.data, schedules.data, staff.data, now, monthStart, todayStart]);

  const chart = useMemo(() => {
    return Array.from({ length: 6 }).map((_, i) => {
      const m = subMonths(monthStart, 5 - i);
      const key = format(m, 'yyyy-MM');
      const values: Record<string, number> = { servico: 0, produto: 0, assinatura: 0 };
      (tx.data ?? []).forEach((x) => {
        if (format(new Date(x.occurred_at), 'yyyy-MM') === key && x.category in values) values[x.category] += Number(x.amount);
      });
      return { label: format(m, 'MMM', { locale: ptBR }).replace('.', ''), values };
    });
  }, [tx.data, monthStart]);

  const lowStock = (products.data ?? []).filter((p) => p.stock <= p.min_stock);
  const loading = tx.loading && !tx.data;
  const pct = (v: number) => `${Math.round(v * 100)}%`;

  return (
    <>
      <PageHeader title="Visão geral" description={format(now, "EEEE, dd 'de' MMMM", { locale: ptBR })} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Faturamento hoje" value={money(kpi.today)} icon={CircleDollarSign} loading={loading} />
        <StatCard label="Semana" value={money(kpi.week)} icon={TrendingUp} loading={loading} />
        <StatCard label="Mês" value={money(kpi.month)} icon={Wallet} loading={loading} />
        <StatCard label="Ticket médio" value={money(kpi.ticket)} hint={`${kpi.concluded} atendimentos no mês`} icon={Receipt} loading={loading || monthAppts.loading} />
        <StatCard label="Ocupação hoje" value={pct(kpi.occupancy)} hint="Minutos agendados / jornada" icon={Gauge} loading={todayAppts.loading || schedules.loading} />
        <StatCard label="Cancel. + no-show" value={pct(kpi.lossRate)} hint="No mês" icon={Ban} loading={monthAppts.loading} />
        <StatCard label="Agenda de hoje" value={String((todayAppts.data ?? []).filter((a) => a.status !== 'cancelado').length)} hint="Atendimentos" icon={CalendarCheck} loading={todayAppts.loading} />
        <StatCard label="Estoque baixo" value={String(lowStock.length)} hint="Produtos no mínimo" icon={PackageX} loading={products.loading} />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <section className="card p-5">
          <h2 className="font-semibold">Faturamento por origem</h2>
          <p className="mb-5 text-xs text-zinc-500">Últimos 6 meses · entradas do fluxo de caixa</p>
          {loading ? <Skeleton className="h-64" /> : <StackedBarChart data={chart} series={SERIES} format={money} />}
        </section>

        <section className="card p-5">
          <h2 className="mb-4 font-semibold">Próximos de hoje</h2>
          {todayAppts.loading && !todayAppts.data ? (
            <Skeleton className="h-64" />
          ) : (
            <ul className="divide-y divide-white/5">
              {(todayAppts.data ?? [])
                .filter((a) => a.status !== 'cancelado')
                .slice(0, 8)
                .map((a) => (
                  <li key={a.id} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="w-12 font-semibold tabular-nums">{fmtTime(a.starts_at)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{a.client_name}</span>
                      <span className="block truncate text-xs text-zinc-500">{a.barber?.full_name}</span>
                    </span>
                    <StatusBadge status={a.status} />
                  </li>
                ))}
              {!(todayAppts.data ?? []).some((a) => a.status !== 'cancelado') && <p className="py-8 text-center text-sm text-zinc-500">Nenhum atendimento hoje.</p>}
            </ul>
          )}
          {lowStock.length > 0 && (
            <div className="mt-5 rounded-xl border border-orange-500/20 bg-orange-500/5 p-3 text-xs text-orange-300">
              Repor: {lowStock.map((p) => `${p.name} (${p.stock})`).join(', ')}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
