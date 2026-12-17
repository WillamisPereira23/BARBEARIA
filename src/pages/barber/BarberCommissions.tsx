import { useMemo } from 'react';
import { isSameDay, isSameWeek, startOfMonth } from 'date-fns';
import { BadgePercent, CalendarDays, CalendarRange, Receipt, Wallet } from 'lucide-react';
import { PageHeader } from '@/components/layout/DashboardLayout';
import { EmptyState, SkeletonList } from '@/components/ui/Feedback';
import { StatCard } from '@/components/ui/StatCard';
import { useAuth } from '@/hooks/useAuth';
import { useAppointments } from '@/hooks/useAppointments';
import { fmtDate, money } from '@/lib/format';

export default function BarberCommissions() {
  const { user, profile } = useAuth();
  const from = useMemo(() => startOfMonth(new Date()), []);
  const { data, loading } = useAppointments({ barberId: user?.id, from, statuses: ['concluido'], ascending: false }, !!user);

  const stats = useMemo(() => {
    const now = new Date();
    const rows = (data ?? []).map((a) => {
      const items = a.items ?? [];
      return {
        a,
        date: new Date(a.finished_at ?? a.starts_at),
        services: items.filter((i) => i.item_type === 'servico').reduce((n, i) => n + Number(i.commission_value), 0),
        products: items.filter((i) => i.item_type === 'produto').reduce((n, i) => n + Number(i.commission_value), 0),
        revenue: Number(a.total_price),
      };
    });
    const sum = (list: typeof rows) => list.reduce((n, r) => n + r.services + r.products, 0);
    return {
      rows,
      day: sum(rows.filter((r) => isSameDay(r.date, now))),
      week: sum(rows.filter((r) => isSameWeek(r.date, now, { weekStartsOn: 1 }))),
      month: sum(rows),
      revenue: rows.reduce((n, r) => n + r.revenue, 0),
    };
  }, [data]);

  return (
    <>
      <PageHeader
        title="Minhas comissões"
        description={`Serviços: ${profile?.commission_service_pct ?? 0}% · Produtos: ${profile?.commission_product_pct ?? 0}% (definidos pela administração)`}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Hoje" value={money(stats.day)} icon={CalendarDays} loading={loading && !data} />
        <StatCard label="Semana" value={money(stats.week)} icon={CalendarRange} loading={loading && !data} />
        <StatCard label="Mês" value={money(stats.month)} icon={Wallet} loading={loading && !data} />
        <StatCard label="Faturado no mês" value={money(stats.revenue)} hint={`${stats.rows.length} atendimentos`} icon={Receipt} loading={loading && !data} />
      </div>

      {loading && !data ? (
        <SkeletonList rows={4} className="h-14" />
      ) : stats.rows.length === 0 ? (
        <EmptyState icon={BadgePercent} title="Sem comissões neste mês" description="Atendimentos finalizados aparecem aqui automaticamente." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-zinc-500">
              <tr className="border-b border-white/5">
                <th className="p-4">Data</th>
                <th className="p-4">Cliente</th>
                <th className="p-4 text-right">Valor</th>
                <th className="p-4 text-right">Serviços</th>
                <th className="p-4 text-right">Produtos</th>
                <th className="p-4 text-right">Comissão</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {stats.rows.map((r) => (
                <tr key={r.a.id}>
                  <td className="p-4 tabular-nums text-zinc-400">{fmtDate(r.date, 'dd/MM HH:mm')}</td>
                  <td className="p-4">{r.a.client_name}</td>
                  <td className="p-4 text-right tabular-nums">{money(r.revenue)}</td>
                  <td className="p-4 text-right tabular-nums text-zinc-400">{money(r.services)}</td>
                  <td className="p-4 text-right tabular-nums text-zinc-400">{money(r.products)}</td>
                  <td className="p-4 text-right font-semibold tabular-nums text-gold">{money(r.services + r.products)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
