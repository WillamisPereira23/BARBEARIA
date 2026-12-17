import { useMemo, useState } from 'react';
import { addDays } from 'date-fns';
import { toast } from 'sonner';
import { CalendarClock, ChevronLeft, ChevronRight, Crown, Plus, Users } from 'lucide-react';
import { PageHeader } from '@/components/layout/DashboardLayout';
import { AppointmentDetails } from '@/components/booking/AppointmentDetails';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { Input, Select } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { appointmentActions, useAppointments } from '@/hooks/useAppointments';
import { useBarberSchedules, useServices, useShopSettings, useStaff } from '@/hooks/useShopData';
import { unwrap, useQuery } from '@/hooks/useQuery';
import { friendlyError, supabase } from '@/lib/supabase';
import { duration, fmtDate, fmtTime, maskPhone, money } from '@/lib/format';
import { atMinutes, endOfDayLocal, fromMinutes, startOfDayLocal, toMinutes } from '@/lib/time';
import { cn } from '@/lib/cn';
import type { Appointment, ScheduleBlock } from '@/types/database';

const PX_PER_MIN = 1.6;
const tone: Record<string, string> = {
  agendado: 'border-sky-400/40 bg-sky-400/10',
  em_atendimento: 'border-gold/60 bg-gold/15',
  concluido: 'border-emerald-400/40 bg-emerald-400/10',
  no_show: 'border-red-400/40 bg-red-400/10',
};

export default function AdminAgenda() {
  const [date, setDate] = useState(() => startOfDayLocal(new Date()));
  const from = useMemo(() => startOfDayLocal(date), [date]);
  const to = useMemo(() => endOfDayLocal(date), [date]);

  const settings = useShopSettings();
  const staff = useStaff();
  const schedules = useBarberSchedules();
  const appts = useAppointments({ from, to, realtime: true });
  const blocks = useQuery(
    async () => unwrap<ScheduleBlock[]>(await supabase.from('schedule_blocks').select('*').lt('starts_at', to.toISOString()).gt('ends_at', from.toISOString())),
    [from.getTime()],
  );

  const [openId, setOpenId] = useState<string | null>(null);
  const [newSlot, setNewSlot] = useState<{ barberId: string; minutes: number } | null>(null);
  const [rescheduling, setRescheduling] = useState<Appointment | null>(null);

  const day = settings.data?.opening_hours[String(date.getDay())];
  const open = toMinutes(day?.open ?? '08:00')!;
  const close = toMinutes(day?.close ?? '20:00')!;
  const hours = Array.from({ length: Math.ceil((close - open) / 60) }, (_, i) => open + i * 60);
  const list = (appts.data ?? []).filter((a) => a.status !== 'cancelado');
  const selected = appts.data?.find((a) => a.id === openId) ?? null;
  const minutesOf = (iso: string) => new Date(iso).getHours() * 60 + new Date(iso).getMinutes();

  const refetchAll = () => {
    appts.refetch();
    blocks.refetch();
  };

  return (
    <>
      <PageHeader
        title="Agenda global"
        description={fmtDate(date, "EEEE, dd 'de' MMMM")}
        actions={
          <>
            <Button variant="secondary" size="icon" onClick={() => setDate(addDays(date, -1))} aria-label="Dia anterior"><ChevronLeft className="h-4 w-4" /></Button>
            <Input type="date" value={date.toLocaleDateString('sv-SE')} onChange={(e) => e.target.value && setDate(startOfDayLocal(new Date(`${e.target.value}T00:00`)))} className="h-10 w-40" />
            <Button variant="secondary" onClick={() => setDate(startOfDayLocal(new Date()))}>Hoje</Button>
            <Button variant="secondary" size="icon" onClick={() => setDate(addDays(date, 1))} aria-label="Próximo dia"><ChevronRight className="h-4 w-4" /></Button>
          </>
        }
      />

      {staff.loading || settings.loading ? (
        <Skeleton className="h-[500px]" />
      ) : !staff.data?.length ? (
        <EmptyState icon={Users} title="Nenhum profissional ativo" description="Cadastre a equipe em Equipe." />
      ) : day?.closed ? (
        <EmptyState icon={CalendarClock} title="Barbearia fechada neste dia" />
      ) : (
        <div className="card scrollbar-thin overflow-auto">
          <div className="flex min-w-max">
            {/* coluna de horas */}
            <div className="sticky left-0 z-10 w-14 shrink-0 border-r border-white/5 bg-ink-700">
              <div className="h-16 border-b border-white/5" />
              <div className="relative" style={{ height: (close - open) * PX_PER_MIN }}>
                {hours.map((h) => (
                  <span key={h} className="absolute right-2 -translate-y-1/2 text-[11px] tabular-nums text-zinc-500" style={{ top: (h - open) * PX_PER_MIN }}>
                    {fromMinutes(h)}
                  </span>
                ))}
              </div>
            </div>

            {staff.data.map((b) => {
              const sched = schedules.data?.find((s) => s.barber_id === b.id && s.weekday === date.getDay());
              const off = !sched || sched.is_day_off;
              return (
                <div key={b.id} className="w-56 shrink-0 border-r border-white/5 last:border-r-0">
                  <div className="sticky top-0 z-[5] flex h-16 items-center gap-2 border-b border-white/5 bg-ink-700 px-3">
                    <Avatar src={b.avatar_url} name={b.full_name} size={32} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{b.full_name}</p>
                      <p className="text-[11px] text-zinc-500">{off ? 'Folga' : `${sched!.start_time.slice(0, 5)}–${sched!.end_time.slice(0, 5)}`}</p>
                    </div>
                  </div>
                  <div className={cn('relative', off && 'bg-[repeating-linear-gradient(45deg,transparent_0_8px,rgba(255,255,255,.02)_8px_16px)]')} style={{ height: (close - open) * PX_PER_MIN }}>
                    {/* linhas de hora clicáveis para encaixe */}
                    {!off &&
                      Array.from({ length: Math.ceil((close - open) / 30) }).map((_, i) => {
                        const m = open + i * 30;
                        return (
                          <button
                            key={m}
                            onClick={() => setNewSlot({ barberId: b.id, minutes: m })}
                            className="group absolute inset-x-0 border-t border-white/[.04] hover:bg-gold/5"
                            style={{ top: i * 30 * PX_PER_MIN, height: 30 * PX_PER_MIN }}
                            aria-label={`Encaixe às ${fromMinutes(m)}`}
                          >
                            <Plus className="mx-auto hidden h-4 w-4 text-gold/60 group-hover:block" />
                          </button>
                        );
                      })}
                    {/* almoço */}
                    {sched?.lunch_start && sched.lunch_end && !off && (
                      <div
                        className="pointer-events-none absolute inset-x-1 grid place-items-center rounded-lg bg-white/[.03] text-[11px] text-zinc-600"
                        style={{ top: (toMinutes(sched.lunch_start)! - open) * PX_PER_MIN, height: (toMinutes(sched.lunch_end)! - toMinutes(sched.lunch_start)!) * PX_PER_MIN }}
                      >
                        Almoço
                      </div>
                    )}
                    {/* bloqueios */}
                    {(blocks.data ?? [])
                      .filter((x) => x.barber_id === b.id)
                      .map((x) => {
                        const s = Math.max(minutesOf(x.starts_at), open);
                        const e = Math.min(new Date(x.ends_at) > to ? close : minutesOf(x.ends_at), close);
                        return (
                          <div key={x.id} className="pointer-events-none absolute inset-x-1 rounded-lg border border-red-500/20 bg-red-500/10 p-1.5 text-[11px] text-red-300" style={{ top: (s - open) * PX_PER_MIN, height: Math.max(e - s, 10) * PX_PER_MIN }}>
                            Bloqueado {x.reason && `· ${x.reason}`}
                          </div>
                        );
                      })}
                    {/* agendamentos */}
                    {list
                      .filter((a) => a.barber_id === b.id)
                      .map((a) => {
                        const s = minutesOf(a.starts_at);
                        return (
                          <button
                            key={a.id}
                            onClick={() => setOpenId(a.id)}
                            className={cn('absolute inset-x-1 overflow-hidden rounded-lg border p-1.5 text-left text-xs transition hover:brightness-125', tone[a.status])}
                            style={{ top: (s - open) * PX_PER_MIN, height: a.total_duration * PX_PER_MIN - 2 }}
                          >
                            <p className="flex items-center gap-1 font-semibold">
                              {fmtTime(a.starts_at)} {a.client_name.split(' ')[0]}
                              {a.is_priority && <Crown className="h-3 w-3 text-gold" />}
                            </p>
                            <p className="truncate text-zinc-400">{a.items?.map((i) => i.name).join(' + ')}</p>
                          </button>
                        );
                      })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <AppointmentDetails key={selected?.id ?? "none"}
        appointment={selected}
        onClose={() => setOpenId(null)}
        onChanged={refetchAll}
        onReschedule={() => {
          setRescheduling(selected);
          setOpenId(null);
        }}
      />
      <WalkInModal slot={newSlot} date={date} onClose={() => setNewSlot(null)} onDone={refetchAll} staff={staff.data ?? []} />
      <RescheduleModal key={rescheduling?.id ?? 'none'} appointment={rescheduling} onClose={() => setRescheduling(null)} onDone={refetchAll} staff={staff.data ?? []} />
    </>
  );
}

function WalkInModal({ slot, date, onClose, onDone, staff }: { slot: { barberId: string; minutes: number } | null; date: Date; onClose: () => void; onDone: () => void; staff: { id: string; full_name: string }[] }) {
  const services = useServices();
  const [form, setForm] = useState({ name: '', phone: '', serviceIds: [] as string[], time: '', barberId: '' });
  const [loading, setLoading] = useState(false);
  const time = form.time || (slot ? fromMinutes(slot.minutes) : '');
  const barberId = form.barberId || slot?.barberId || '';
  const selected = services.data?.filter((s) => form.serviceIds.includes(s.id)) ?? [];

  const close = () => {
    setForm({ name: '', phone: '', serviceIds: [], time: '', barberId: '' });
    onClose();
  };

  async function submit() {
    if (!form.name || !form.serviceIds.length) return toast.error('Informe o cliente e ao menos um serviço.');
    setLoading(true);
    try {
      await appointmentActions.create({
        serviceIds: form.serviceIds,
        startsAt: atMinutes(date, toMinutes(time)!),
        barberId,
        clientName: form.name,
        clientPhone: form.phone,
      });
      toast.success('Encaixe criado');
      onDone();
      close();
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={!!slot}
      onClose={close}
      title="Novo encaixe"
      description={fmtDate(date, "EEEE, dd/MM")}
      footer={<Button loading={loading} onClick={submit}>Criar agendamento</Button>}
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Cliente" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <Input label="WhatsApp" value={form.phone} onChange={(e) => setForm({ ...form, phone: maskPhone(e.target.value) })} />
          <Select label="Profissional" value={barberId} onChange={(e) => setForm({ ...form, barberId: e.target.value })}>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>{s.full_name}</option>
            ))}
          </Select>
          <Input label="Horário" type="time" step={300} value={time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
        </div>
        <div>
          <p className="label">Serviços</p>
          <div className="flex flex-wrap gap-2">
            {services.data?.map((s) => {
              const on = form.serviceIds.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setForm({ ...form, serviceIds: on ? form.serviceIds.filter((x) => x !== s.id) : [...form.serviceIds, s.id] })}
                  className={cn('rounded-full border px-3 py-1.5 text-xs', on ? 'border-gold bg-gold text-ink' : 'border-white/10 text-zinc-300')}
                >
                  {s.name}
                </button>
              );
            })}
          </div>
          {selected.length > 0 && (
            <p className="mt-3 text-sm text-zinc-400">
              {duration(selected.reduce((n, s) => n + s.duration_min, 0))} · {money(selected.reduce((n, s) => n + Number(s.price), 0))}
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}

function RescheduleModal({ appointment, onClose, onDone, staff }: { appointment: Appointment | null; onClose: () => void; onDone: () => void; staff: { id: string; full_name: string }[] }) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [barberId, setBarberId] = useState('');
  const [loading, setLoading] = useState(false);
  if (!appointment) return null;
  const d = date || new Date(appointment.starts_at).toLocaleDateString('sv-SE');
  const t = time || fmtTime(appointment.starts_at);

  async function submit() {
    setLoading(true);
    try {
      await appointmentActions.reschedule(appointment!.id, new Date(`${d}T${t}:00`), barberId || appointment!.barber_id);
      toast.success('Agendamento remarcado');
      onDone();
      onClose();
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open onClose={onClose} title="Reagendar" description={appointment.client_name} size="sm" footer={<Button loading={loading} onClick={submit}>Salvar</Button>}>
      <div className="space-y-3">
        <Input label="Data" type="date" value={d} onChange={(e) => setDate(e.target.value)} />
        <Input label="Horário" type="time" step={300} value={t} onChange={(e) => setTime(e.target.value)} />
        <Select label="Profissional" value={barberId || appointment.barber_id} onChange={(e) => setBarberId(e.target.value)}>
          {staff.map((s) => (
            <option key={s.id} value={s.id}>{s.full_name}</option>
          ))}
        </Select>
      </div>
    </Modal>
  );
}
