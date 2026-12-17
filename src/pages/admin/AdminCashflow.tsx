import { useMemo, useState } from 'react';
import { addMonths, endOfMonth, format, startOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import { ArrowDownCircle, ArrowUpCircle, BadgePercent, ChevronLeft, ChevronRight, Plus, Scale, Trash2, Wallet } from 'lucide-react';
import { PageHeader } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/Button';
import { Badge, EmptyState, SkeletonList } from '@/components/ui/Feedback';
import { Input, Select } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { StatCard } from '@/components/ui/StatCard';
import { useStaff } from '@/hooks/useShopData';
import { unwrap, useQuery } from '@/hooks/useQuery';
import { friendlyError, supabase } from '@/lib/supabase';
import { fmtDate, money } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { Transaction } from '@/types/database';

const IN_CATS = ['servico', 'produto', 'assinatura', 'outros'];
const OUT_CATS = ['aluguel', 'luz', 'agua', 'internet', 'insumos', 'comissao', 'marketing', 'impostos', 'outros'];

export default function AdminCashflow() {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const from = month;
  const to = endOfMonth(month);
  const [typeFilter, setTypeFilter] = useState<'todos' | 'entrada' | 'saida'>('todos');
  const [modal, setModal] = useState<'entrada' | 'saida' | null>(null);
  const [payOpen, setPayOpen] = useState(false);

  const tx = useQuery(
    async () => unwrap<Transaction[]>(await supabase.from('transactions').select('*').gte('occurred_at', from.toISOString()).lte('occurred_at', to.toISOString()).order('occurred_at', { ascending: false })),
    [from.getTime()],
  );

  const totals = useMemo(() => {
    const t = tx.data ?? [];
    const inSum = t.filter((x) => x.type === 'entrada').reduce((n, x) => n + Number(x.amount), 0);
    const outSum = t.filter((x) => x.type === 'saida').reduce((n, x) => n + Number(x.amount), 0);
    return { inSum, outSum, balance: inSum - outSum };
  }, [tx.data]);

  const list = (tx.data ?? []).filter((x) => typeFilter === 'todos' || x.type === typeFilter);

  async function remove(id: string) {
    if (!confirm('Excluir este lançamento?')) return;
    const { error } = await supabase.from('transactions').delete().eq('id', id);
    if (error) return toast.error(friendlyError(error));
    toast.success('Lançamento excluído');
    tx.refetch();
  }

  return (
    <>
      <PageHeader
        title="Fluxo de caixa"
        description={format(month, "MMMM 'de' yyyy", { locale: ptBR })}
        actions={
          <>
            <Button variant="secondary" size="icon" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mês anterior"><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="secondary" size="icon" onClick={() => setMonth(addMonths(month, 1))} aria-label="Próximo mês"><ChevronRight className="h-4 w-4" /></Button>
            <Button variant="secondary" onClick={() => setPayOpen(true)}><BadgePercent className="h-4 w-4" /> Pagar comissões</Button>
            <Button variant="outline" onClick={() => setModal('entrada')}><Plus className="h-4 w-4" /> Entrada</Button>
            <Button variant="danger" onClick={() => setModal('saida')}><Plus className="h-4 w-4" /> Saída</Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Entradas" value={money(totals.inSum)} icon={ArrowUpCircle} loading={tx.loading && !tx.data} />
        <StatCard label="Saídas" value={money(totals.outSum)} icon={ArrowDownCircle} loading={tx.loading && !tx.data} />
        <StatCard label="Saldo" value={money(totals.balance)} icon={Scale} loading={tx.loading && !tx.data} />
      </div>

      <div className="mb-3 flex gap-1">
        {(['todos', 'entrada', 'saida'] as const).map((f) => (
          <button key={f} onClick={() => setTypeFilter(f)} className={cn('rounded-lg px-3 py-1.5 text-xs capitalize', typeFilter === f ? 'bg-gold font-semibold text-ink' : 'bg-ink-700 text-zinc-400')}>
            {f === 'saida' ? 'saídas' : f === 'entrada' ? 'entradas' : 'todos'}
          </button>
        ))}
      </div>

      {tx.loading && !tx.data ? (
        <SkeletonList rows={5} className="h-12" />
      ) : !list.length ? (
        <EmptyState icon={Wallet} title="Sem lançamentos no período" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-zinc-500">
              <tr className="border-b border-white/5"><th className="p-4">Data</th><th className="p-4">Descrição</th><th className="p-4">Categoria</th><th className="p-4">Pagamento</th><th className="p-4 text-right">Valor</th><th className="p-4" /></tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {list.map((x) => (
                <tr key={x.id}>
                  <td className="p-4 tabular-nums text-zinc-400">{fmtDate(x.occurred_at, 'dd/MM HH:mm')}</td>
                  <td className="p-4">{x.description ?? '—'}</td>
                  <td className="p-4"><Badge className="capitalize">{x.category}</Badge></td>
                  <td className="p-4 capitalize text-zinc-400">{x.payment_method ?? '—'}</td>
                  <td className={cn('p-4 text-right font-semibold tabular-nums', x.type === 'entrada' ? 'text-emerald-400' : 'text-red-400')}>
                    {x.type === 'entrada' ? '+' : '−'} {money(x.amount)}
                  </td>
                  <td className="p-4 text-right">
                    <Button variant="ghost" size="icon" onClick={() => remove(x.id)} aria-label="Excluir"><Trash2 className="h-4 w-4" /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <EntryModal type={modal} onClose={() => setModal(null)} onDone={tx.refetch} />
      <PayCommissionsModal open={payOpen} month={month} onClose={() => setPayOpen(false)} onDone={tx.refetch} existing={tx.data ?? []} />
    </>
  );
}

function EntryModal({ type, onClose, onDone }: { type: 'entrada' | 'saida' | null; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({ amount: '', category: '', description: '', payment_method: 'pix', date: new Date().toLocaleDateString('sv-SE') });
  const [loading, setLoading] = useState(false);
  const cats = type === 'entrada' ? IN_CATS : OUT_CATS;

  async function save() {
    if (!Number(form.amount)) return toast.error('Informe o valor.');
    setLoading(true);
    const { error } = await supabase.from('transactions').insert({
      type,
      amount: Number(form.amount),
      category: form.category || cats[0],
      description: form.description || null,
      payment_method: form.payment_method,
      occurred_at: new Date(`${form.date}T12:00:00`).toISOString(),
    });
    setLoading(false);
    if (error) return toast.error(friendlyError(error));
    toast.success('Lançamento registrado');
    setForm({ ...form, amount: '', description: '' });
    onDone();
    onClose();
  }

  return (
    <Modal open={!!type} onClose={onClose} title={type === 'entrada' ? 'Nova entrada' : 'Nova saída'} size="sm" footer={<Button loading={loading} onClick={save}>Registrar</Button>}>
      <div className="space-y-3">
        <Input label="Valor (R$)" type="number" step={0.01} min={0} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
        <Select label="Categoria" value={form.category || cats[0]} onChange={(e) => setForm({ ...form, category: e.target.value })}>
          {cats.map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
        <Input label="Descrição" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Data" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          <Select label="Forma" value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })}>
            <option value="pix">Pix</option><option value="cartao">Cartão</option><option value="dinheiro">Dinheiro</option><option value="boleto">Boleto</option><option value="transferencia">Transferência</option>
          </Select>
        </div>
      </div>
    </Modal>
  );
}

/** Calcula comissões do mês por profissional e registra a saída correspondente */
function PayCommissionsModal({ open, month, onClose, onDone, existing }: { open: boolean; month: Date; onClose: () => void; onDone: () => void; existing: Transaction[] }) {
  const staff = useStaff(true);
  const data = useQuery(
    async () =>
      unwrap<{ barber_id: string; items: { commission_value: number }[] }[]>(
        await supabase
          .from('appointments')
          .select('barber_id, items:appointment_items(commission_value)')
          .eq('status', 'concluido')
          .gte('starts_at', month.toISOString())
          .lte('starts_at', endOfMonth(month).toISOString()),
      ),
    [month.getTime(), open],
    { enabled: open },
  );

  const rows = useMemo(() => {
    const map = new Map<string, number>();
    (data.data ?? []).forEach((a) => map.set(a.barber_id, (map.get(a.barber_id) ?? 0) + a.items.reduce((n, i) => n + Number(i.commission_value), 0)));
    return [...map.entries()].map(([id, total]) => {
      const paid = existing.filter((t) => t.type === 'saida' && t.category === 'comissao' && t.barber_id === id).reduce((n, t) => n + Number(t.amount), 0);
      return { id, name: staff.data?.find((s) => s.id === id)?.full_name ?? '—', total, paid, due: Math.max(total - paid, 0) };
    });
  }, [data.data, staff.data, existing]);

  async function pay(r: (typeof rows)[number]) {
    const { error } = await supabase.from('transactions').insert({
      type: 'saida', category: 'comissao', amount: Number(r.due.toFixed(2)), barber_id: r.id,
      description: `Comissão ${format(month, 'MM/yyyy')} - ${r.name}`, payment_method: 'pix',
    });
    if (error) return toast.error(friendlyError(error));
    toast.success(`Comissão de ${r.name} registrada`);
    onDone();
  }

  return (
    <Modal open={open} onClose={onClose} title="Comissões do mês" description={format(month, "MMMM 'de' yyyy", { locale: ptBR })}>
      {data.loading ? (
        <SkeletonList rows={3} className="h-12" />
      ) : !rows.length ? (
        <p className="py-6 text-center text-sm text-zinc-500">Nenhum atendimento concluído no período.</p>
      ) : (
        <ul className="divide-y divide-white/5">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-3 text-sm">
              <div className="flex-1">
                <p className="font-medium">{r.name}</p>
                <p className="text-xs text-zinc-500">Gerado {money(r.total)} · Pago {money(r.paid)}</p>
              </div>
              <span className="font-semibold tabular-nums text-gold">{money(r.due)}</span>
              <Button size="sm" disabled={r.due <= 0} onClick={() => pay(r)}>Pagar</Button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
