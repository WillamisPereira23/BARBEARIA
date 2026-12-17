import { useState } from 'react';
import { toast } from 'sonner';
import { CalendarClock, CheckCircle2, Clock, Crown, MessageCircle, Minus, Package, Play, Plus, Scissors, Trash2, UserX, XCircle } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { appointmentActions } from '@/hooks/useAppointments';
import { useProducts, useServices } from '@/hooks/useShopData';
import { duration, fmtDateTime, money } from '@/lib/format';
import { friendlyError } from '@/lib/supabase';
import { whatsappLink } from '@/lib/whatsapp';
import type { Appointment, AppointmentStatus } from '@/types/database';

const PAYMENTS = [
  { value: 'pix', label: 'Pix' },
  { value: 'cartao', label: 'Cartão' },
  { value: 'dinheiro', label: 'Dinheiro' },
  { value: 'vip', label: 'Clube VIP' },
  { value: 'fidelidade', label: 'Fidelidade' },
  { value: 'local', label: 'A definir' },
];

/**
 * Painel do atendimento: iniciar, lançar extras (upsell na cadeira), finalizar com forma de pagamento, no-show.
 */
export function AppointmentDetails({ appointment, onClose, onChanged, onReschedule }: { appointment: Appointment | null; onClose: () => void; onChanged: () => void; onReschedule?: () => void }) {
  const products = useProducts();
  const services = useServices();
  const [busy, setBusy] = useState<string | null>(null);
  const [extraType, setExtraType] = useState<'produto' | 'servico'>('produto');
  const [extraId, setExtraId] = useState('');
  const [qty, setQty] = useState(1);
  const [payment, setPayment] = useState<string>('');

  if (!appointment) return null;
  const a = appointment;
  const open = a.status === 'agendado' || a.status === 'em_atendimento';
  const items = a.items ?? [];

  async function run(key: string, fn: () => Promise<void>, success: string) {
    setBusy(key);
    try {
      await fn();
      toast.success(success);
      onChanged();
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setBusy(null);
    }
  }

  const setStatus = (s: AppointmentStatus, msg: string) => run(s, () => appointmentActions.setStatus(a.id, s), msg);

  async function finish() {
    await run(
      'finish',
      async () => {
        const method = payment || (a.payment_method !== 'local' ? a.payment_method : 'pix');
        await appointmentActions.setPaymentMethod(a.id, method);
        await appointmentActions.setStatus(a.id, 'concluido');
      },
      'Atendimento finalizado e lançado no caixa!',
    );
    onClose();
  }

  async function addExtra() {
    if (!extraId) return;
    await run(
      'add',
      () => appointmentActions.addItem(a.id, extraType === 'produto' ? { productId: extraId, quantity: qty } : { serviceId: extraId, quantity: qty }),
      'Item adicionado',
    );
    setExtraId('');
    setQty(1);
  }

  return (
    <Modal open onClose={onClose} title={a.client_name} description={fmtDateTime(a.starts_at)} size="lg">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={a.status} />
          {a.is_priority && (
            <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-0.5 text-xs text-gold">
              <Crown className="h-3 w-3" /> VIP
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
            <Clock className="h-3 w-3" /> {duration(a.total_duration)}
          </span>
          {a.client_phone && (
            <a href={whatsappLink(a.client_phone, `Olá ${a.client_name.split(' ')[0]}! Aqui é da barbearia sobre seu horário de ${fmtDateTime(a.starts_at)}.`)} target="_blank" rel="noreferrer" className="ml-auto">
              <Button variant="ghost" size="sm">
                <MessageCircle className="h-4 w-4" /> {a.client_phone}
              </Button>
            </a>
          )}
        </div>

        {a.notes && <p className="rounded-xl border border-white/5 bg-ink-800 p-3 text-sm text-zinc-300">“{a.notes}”</p>}

        <div className="rounded-2xl border border-white/5">
          <ul className="divide-y divide-white/5">
            {items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                {i.item_type === 'produto' ? <Package className="h-4 w-4 text-zinc-500" /> : <Scissors className="h-4 w-4 text-zinc-500" />}
                <span className="flex-1">
                  {i.quantity > 1 && `${i.quantity}x `}
                  {i.name}
                  {Number(i.unit_price) < Number(i.base_price) && <span className="ml-2 text-xs text-emerald-400">desconto</span>}
                </span>
                <span className="tabular-nums">{money(i.total)}</span>
                {open && i.item_type === 'produto' && (
                  <button
                    onClick={() => run(`rm-${i.id}`, () => appointmentActions.removeItem(i.id), 'Item removido')}
                    className="rounded p-1 text-zinc-500 hover:text-red-400"
                    aria-label="Remover"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
          <div className="flex justify-between border-t border-white/5 px-4 py-3 font-semibold">
            <span>Total{Number(a.discount) > 0 && <span className="ml-2 text-xs font-normal text-emerald-400">(- {money(a.discount)} fidelidade)</span>}</span>
            <span className="tabular-nums text-gold">{money(a.total_price)}</span>
          </div>
        </div>

        {open && (
          <div className="rounded-2xl border border-dashed border-white/10 p-4">
            <p className="mb-3 text-sm font-medium">Lançar extra na cadeira</p>
            <div className="grid gap-2 sm:grid-cols-[130px_1fr_110px_auto]">
              <Select value={extraType} onChange={(e) => { setExtraType(e.target.value as 'produto' | 'servico'); setExtraId(''); }}>
                <option value="produto">Produto</option>
                <option value="servico">Serviço</option>
              </Select>
              <Select value={extraId} onChange={(e) => setExtraId(e.target.value)}>
                <option value="">Selecione...</option>
                {extraType === 'produto'
                  ? products.data?.map((p) => (
                      <option key={p.id} value={p.id} disabled={p.stock < 1}>
                        {p.name} — {money(p.price)} ({p.stock} em estoque)
                      </option>
                    ))
                  : services.data?.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} — {money(s.price)}
                      </option>
                    ))}
              </Select>
              <div className="flex items-center rounded-xl border border-white/10 bg-ink-800">
                <button className="p-2.5" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Menos"><Minus className="h-4 w-4" /></button>
                <span className="flex-1 text-center text-sm tabular-nums">{qty}</span>
                <button className="p-2.5" onClick={() => setQty(qty + 1)} aria-label="Mais"><Plus className="h-4 w-4" /></button>
              </div>
              <Button variant="secondary" onClick={addExtra} loading={busy === 'add'} disabled={!extraId}>
                Adicionar
              </Button>
            </div>
          </div>
        )}

        {a.status === 'em_atendimento' && (
          <Select label="Forma de pagamento" value={payment || (a.payment_method !== 'local' ? a.payment_method : 'pix')} onChange={(e) => setPayment(e.target.value)}>
            {PAYMENTS.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </Select>
        )}

        <div className="flex flex-wrap gap-2 border-t border-white/5 pt-4">
          {a.status === 'agendado' && (
            <>
              <Button onClick={() => setStatus('em_atendimento', 'Atendimento iniciado')} loading={busy === 'em_atendimento'}>
                <Play className="h-4 w-4" /> Iniciar atendimento
              </Button>
              <Button variant="secondary" onClick={() => setStatus('no_show', 'Marcado como não compareceu')} loading={busy === 'no_show'}>
                <UserX className="h-4 w-4" /> Não compareceu
              </Button>
              {onReschedule && (
                <Button variant="secondary" onClick={onReschedule}>
                  <CalendarClock className="h-4 w-4" /> Reagendar
                </Button>
              )}
              <Button variant="danger" onClick={() => run('cancel', () => appointmentActions.cancel(a.id), 'Agendamento cancelado')} loading={busy === 'cancel'}>
                <XCircle className="h-4 w-4" /> Cancelar
              </Button>
            </>
          )}
          {a.status === 'em_atendimento' && (
            <Button onClick={finish} loading={busy === 'finish'} className="w-full sm:w-auto">
              <CheckCircle2 className="h-4 w-4" /> Finalizar e cobrar {money(a.total_price)}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
