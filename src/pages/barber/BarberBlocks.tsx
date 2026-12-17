import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Ban, Coffee, Plus, Sun, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/Button';
import { EmptyState, SkeletonList } from '@/components/ui/Feedback';
import { Input, Select } from '@/components/ui/Field';
import { useAuth } from '@/hooks/useAuth';
import { useStaff } from '@/hooks/useShopData';
import { unwrap, useQuery } from '@/hooks/useQuery';
import { friendlyError, supabase } from '@/lib/supabase';
import { fmtDate, fmtTime } from '@/lib/format';
import type { ScheduleBlock } from '@/types/database';

const today = () => new Date().toLocaleDateString('sv-SE'); // yyyy-MM-dd local

export default function BarberBlocks() {
  const { user, role } = useAuth();
  const staff = useStaff();
  const [barberId, setBarberId] = useState<string>('');
  const target = role === 'admin' && barberId ? barberId : user?.id;
  const [form, setForm] = useState({ date: today(), start: '12:00', end: '13:00', reason: '' });
  const [saving, setSaving] = useState(false);

  const blocks = useQuery(
    async () =>
      unwrap<(ScheduleBlock & { barber: { full_name: string } | null })[]>(
        await supabase
          .from('schedule_blocks')
          .select('*, barber:profiles!schedule_blocks_barber_id_fkey(full_name)')
          .gte('ends_at', new Date().toISOString())
          .order('starts_at')
          .match(role === 'admin' && !barberId ? {} : { barber_id: target }),
      ),
    [target, role, barberId],
    { enabled: !!user },
  );

  async function create(e: FormEvent | null, preset?: { start: string; end: string; reason: string }) {
    e?.preventDefault();
    const f = { ...form, ...preset };
    const starts = new Date(`${f.date}T${f.start}:00`);
    const ends = new Date(`${f.date}T${f.end}:00`);
    if (ends <= starts) return toast.error('O fim deve ser depois do início.');
    setSaving(true);
    const { error } = await supabase.from('schedule_blocks').insert({
      barber_id: target,
      starts_at: starts.toISOString(),
      ends_at: ends.toISOString(),
      reason: f.reason || null,
    });
    setSaving(false);
    if (error) return toast.error(friendlyError(error));
    toast.success('Horário bloqueado');
    blocks.refetch();
  }

  async function remove(id: string) {
    const { error } = await supabase.from('schedule_blocks').delete().eq('id', id);
    if (error) return toast.error(friendlyError(error));
    toast.success('Bloqueio removido');
    blocks.refetch();
  }

  return (
    <>
      <PageHeader title="Bloqueio de horários" description="Folgas, almoço estendido ou imprevistos. Horários bloqueados somem do agendamento online." />

      <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
        <form onSubmit={(e) => create(e)} className="card h-fit space-y-4 p-5">
          {role === 'admin' && (
            <Select label="Profissional" value={barberId} onChange={(e) => setBarberId(e.target.value)}>
              <option value="">Eu mesmo</option>
              {staff.data?.filter((s) => s.id !== user?.id).map((s) => (
                <option key={s.id} value={s.id}>{s.full_name}</option>
              ))}
            </Select>
          )}
          <Input label="Data" type="date" value={form.date} min={today()} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Início" type="time" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} required />
            <Input label="Fim" type="time" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} required />
          </div>
          <Input label="Motivo" placeholder="Ex.: consulta médica" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          <Button type="submit" className="w-full" loading={saving}>
            <Plus className="h-4 w-4" /> Bloquear
          </Button>
          <div className="grid grid-cols-2 gap-2 border-t border-white/5 pt-4">
            <Button type="button" variant="secondary" size="sm" onClick={() => create(null, { start: '12:00', end: '13:00', reason: 'Almoço' })}>
              <Coffee className="h-4 w-4" /> Almoço 12–13h
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => create(null, { start: '00:00', end: '23:59', reason: 'Folga' })}>
              <Sun className="h-4 w-4" /> Dia inteiro
            </Button>
          </div>
        </form>

        <div>
          {blocks.loading && !blocks.data ? (
            <SkeletonList rows={3} className="h-16" />
          ) : !blocks.data?.length ? (
            <EmptyState icon={Ban} title="Nenhum bloqueio futuro" description="Sua agenda está totalmente aberta para agendamentos." />
          ) : (
            <ul className="space-y-2">
              {blocks.data.map((b) => (
                <li key={b.id} className="card flex items-center gap-4 p-4">
                  <Ban className="h-5 w-5 text-red-400" />
                  <div className="flex-1">
                    <p className="font-medium capitalize">{fmtDate(b.starts_at, "EEEE, dd/MM")}</p>
                    <p className="text-sm text-zinc-400">
                      {fmtTime(b.starts_at)} – {fmtTime(b.ends_at)} {b.reason && `· ${b.reason}`} {role === 'admin' && b.barber && `· ${b.barber.full_name}`}
                    </p>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => remove(b.id)} aria-label="Remover">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
