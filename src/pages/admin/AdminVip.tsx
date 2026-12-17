import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Crown, Pencil, Plus, Users } from 'lucide-react';
import { PageHeader } from '@/components/layout/DashboardLayout';
import { planRules } from '@/components/landing/VipSection';
import { Button } from '@/components/ui/Button';
import { Badge, EmptyState, SkeletonList } from '@/components/ui/Feedback';
import { Input, Select, Textarea, Toggle } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { StatCard } from '@/components/ui/StatCard';
import { useVipPlans } from '@/hooks/useShopData';
import { unwrap, useQuery } from '@/hooks/useQuery';
import { friendlyError, supabase } from '@/lib/supabase';
import { CATEGORY_LABEL, fmtDate, money, WEEKDAYS_SHORT } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { ServiceCategory, SubscriptionStatus, UserSubscription, VipPlan } from '@/types/database';
import { AlertTriangle, CircleDollarSign } from 'lucide-react';

const tone = { ativa: 'green', pendente: 'orange', inadimplente: 'red', cancelada: 'gray' } as const;
const emptyPlan: Partial<VipPlan> = {
  name: '', description: '', price: 99.9, benefits: [], included_categories: ['cabelo'], allowed_weekdays: [0, 1, 2, 3, 4, 5, 6],
  monthly_credits: null, product_discount_pct: 10, is_active: true, highlight: false, sort_order: 0,
};

export default function AdminVip() {
  const plans = useVipPlans(true);
  const [filter, setFilter] = useState<SubscriptionStatus | 'todas'>('todas');
  const subs = useQuery(
    async () =>
      unwrap<UserSubscription[]>(
        await supabase.from('user_subscriptions').select('*, plan:vip_plans(*), profile:profiles!user_subscriptions_user_id_fkey(full_name, email, phone)').order('created_at', { ascending: false }),
      ),
    [],
  );
  const [editing, setEditing] = useState<Partial<VipPlan> | null>(null);
  const [saving, setSaving] = useState(false);

  const list = (subs.data ?? []).filter((s) => filter === 'todas' || s.status === filter);
  const mrr = useMemo(() => (subs.data ?? []).filter((s) => s.status === 'ativa').reduce((n, s) => n + Number(s.plan?.price ?? 0), 0), [subs.data]);

  async function savePlan() {
    if (!editing?.name) return toast.error('Informe o nome do plano.');
    setSaving(true);
    const { id, ...rest } = editing;
    const payload = { ...rest, price: Number(rest.price), product_discount_pct: Number(rest.product_discount_pct), monthly_credits: rest.monthly_credits ? Number(rest.monthly_credits) : null };
    const { error } = id ? await supabase.from('vip_plans').update(payload).eq('id', id) : await supabase.from('vip_plans').insert(payload);
    setSaving(false);
    if (error) return toast.error(friendlyError(error));
    toast.success('Plano salvo');
    setEditing(null);
    plans.refetch();
  }

  async function activate(s: UserSubscription) {
    const { error } = await supabase.rpc('activate_subscription', { p_subscription_id: s.id, p_payment_method: 'pix' });
    if (error) return toast.error(friendlyError(error));
    toast.success('Pagamento confirmado e assinatura ativada');
    subs.refetch();
  }

  async function setStatus(s: UserSubscription, status: SubscriptionStatus) {
    const { error } = await supabase.from('user_subscriptions').update({ status, ...(status === 'cancelada' ? { canceled_at: new Date().toISOString() } : {}) }).eq('id', s.id);
    if (error) return toast.error(friendlyError(error));
    toast.success('Assinatura atualizada');
    subs.refetch();
  }

  const toggleArr = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  return (
    <>
      <PageHeader title="Clube VIP" description="Planos de assinatura e gestão de assinantes." actions={<Button onClick={() => setEditing({ ...emptyPlan })}><Plus className="h-4 w-4" /> Novo plano</Button>} />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Receita recorrente" value={money(mrr)} hint="MRR (assinaturas ativas)" icon={CircleDollarSign} loading={subs.loading} />
        <StatCard label="Ativos" value={String(subs.data?.filter((s) => s.status === 'ativa').length ?? 0)} icon={Crown} loading={subs.loading} />
        <StatCard label="Pendentes" value={String(subs.data?.filter((s) => s.status === 'pendente').length ?? 0)} icon={Users} loading={subs.loading} />
        <StatCard label="Inadimplentes" value={String(subs.data?.filter((s) => s.status === 'inadimplente').length ?? 0)} icon={AlertTriangle} loading={subs.loading} />
      </div>

      <h2 className="mb-3 font-semibold">Planos</h2>
      <div className="mb-8 grid gap-3 md:grid-cols-3">
        {plans.data?.map((p) => (
          <div key={p.id} className={cn('card p-5', !p.is_active && 'opacity-50', p.highlight && 'border-gold/40')}>
            <div className="flex items-start justify-between">
              <div>
                <p className="font-semibold">{p.name}</p>
                <p className="text-2xl font-bold tabular-nums text-gold">{money(p.price)}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setEditing(p)} aria-label="Editar"><Pencil className="h-4 w-4" /></Button>
            </div>
            <p className="mt-2 text-xs text-zinc-400">{planRules(p)}</p>
            <p className="mt-1 text-xs text-zinc-500">Cobre: {p.included_categories.map((c) => CATEGORY_LABEL[c]).join(', ')} · {p.product_discount_pct}% off produtos</p>
          </div>
        ))}
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">Assinantes</h2>
        <div className="flex flex-wrap gap-1">
          {(['todas', 'ativa', 'pendente', 'inadimplente', 'cancelada'] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={cn('rounded-lg px-3 py-1.5 text-xs capitalize', filter === f ? 'bg-gold font-semibold text-ink' : 'bg-ink-700 text-zinc-400')}>
              {f}
            </button>
          ))}
        </div>
      </div>
      {subs.loading && !subs.data ? (
        <SkeletonList rows={3} className="h-14" />
      ) : !list.length ? (
        <EmptyState icon={Users} title="Nenhum assinante neste filtro" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-zinc-500">
              <tr className="border-b border-white/5">
                <th className="p-4">Cliente</th><th className="p-4">Plano</th><th className="p-4">Status</th><th className="p-4">Ciclo até</th><th className="p-4">Créditos</th><th className="p-4" />
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {list.map((s) => (
                <tr key={s.id}>
                  <td className="p-4">
                    <p className="font-medium">{s.profile?.full_name}</p>
                    <p className="text-xs text-zinc-500">{s.profile?.phone ?? s.profile?.email}</p>
                  </td>
                  <td className="p-4">{s.plan?.name}</td>
                  <td className="p-4"><Badge tone={tone[s.status]}>{s.status}</Badge></td>
                  <td className="p-4 tabular-nums">{fmtDate(s.current_period_end, 'dd/MM/yyyy')}</td>
                  <td className="p-4 tabular-nums">{s.credits_used} / {s.plan?.monthly_credits ?? '∞'}</td>
                  <td className="p-4">
                    <div className="flex justify-end gap-1">
                      {s.status !== 'cancelada' && (
                        <Button size="sm" variant="outline" onClick={() => activate(s)}>
                          {s.status === 'ativa' ? 'Renovar' : 'Confirmar pgto'}
                        </Button>
                      )}
                      {s.status === 'ativa' && <Button size="sm" variant="ghost" onClick={() => setStatus(s, 'inadimplente')}>Inadimplente</Button>}
                      {s.status !== 'cancelada' && <Button size="sm" variant="danger" onClick={() => setStatus(s, 'cancelada')}>Cancelar</Button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Editar plano' : 'Novo plano'} size="lg" footer={<Button loading={saving} onClick={savePlan}>Salvar plano</Button>}>
        {editing && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Nome" value={editing.name ?? ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              <Input label="Preço mensal (R$)" type="number" step={0.1} value={editing.price ?? 0} onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })} />
            </div>
            <Textarea label="Descrição" value={editing.description ?? ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            <Textarea label="Benefícios (um por linha)" value={(editing.benefits ?? []).join('\n')} onChange={(e) => setEditing({ ...editing, benefits: e.target.value.split('\n').filter(Boolean) })} />
            <div>
              <p className="label">Categorias cobertas</p>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(CATEGORY_LABEL) as ServiceCategory[]).map((c) => (
                  <button key={c} type="button" onClick={() => setEditing({ ...editing, included_categories: toggleArr(editing.included_categories ?? [], c) })} className={cn('rounded-full border px-3 py-1.5 text-xs', editing.included_categories?.includes(c) ? 'border-gold bg-gold text-ink' : 'border-white/10')}>
                    {CATEGORY_LABEL[c]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="label">Dias permitidos</p>
              <div className="flex flex-wrap gap-2">
                {WEEKDAYS_SHORT.map((d, i) => (
                  <button key={d} type="button" onClick={() => setEditing({ ...editing, allowed_weekdays: toggleArr(editing.allowed_weekdays ?? [], i).sort() })} className={cn('h-9 w-12 rounded-lg border text-xs', editing.allowed_weekdays?.includes(i) ? 'border-gold bg-gold text-ink' : 'border-white/10')}>
                    {d}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Select label="Uso mensal" value={editing.monthly_credits === null ? 'ilimitado' : 'limitado'} onChange={(e) => setEditing({ ...editing, monthly_credits: e.target.value === 'ilimitado' ? null : 2 })}>
                <option value="ilimitado">Ilimitado</option>
                <option value="limitado">Limitado</option>
              </Select>
              {editing.monthly_credits !== null && (
                <Input label="Atendimentos/mês" type="number" min={1} value={editing.monthly_credits ?? 1} onChange={(e) => setEditing({ ...editing, monthly_credits: Number(e.target.value) })} />
              )}
              <Input label="Desconto em produtos (%)" type="number" min={0} max={100} value={editing.product_discount_pct ?? 0} onChange={(e) => setEditing({ ...editing, product_discount_pct: Number(e.target.value) })} />
            </div>
            <div className="flex flex-wrap gap-6">
              <Toggle checked={!!editing.is_active} onChange={(v) => setEditing({ ...editing, is_active: v })} label="Ativo" />
              <Toggle checked={!!editing.highlight} onChange={(v) => setEditing({ ...editing, highlight: v })} label="Destacar na vitrine" />
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
