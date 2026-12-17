import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { addDays } from 'date-fns';
import { toast } from 'sonner';
import {
  ArrowLeft, ArrowRight, CalendarDays, Check, CheckCircle2, Clock, Crown, Gift, MessageCircle, Scissors, Shuffle, Star, User,
} from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { Textarea, Toggle } from '@/components/ui/Field';
import { useAuth } from '@/hooks/useAuth';
import { appointmentActions, useBusySlots } from '@/hooks/useAppointments';
import { useBarberSchedules, usePublicBarbers, useServices, useShopSettings } from '@/hooks/useShopData';
import { useVipClub } from '@/hooks/useVipClub';
import { computeAvailableSlots, pickLeastBusy, type SlotOption } from '@/lib/slots';
import { CATEGORY_LABEL, duration, fmtDateTime, money, WEEKDAYS_SHORT } from '@/lib/format';
import { endOfDayLocal, startOfDayLocal } from '@/lib/time';
import { friendlyError } from '@/lib/supabase';
import { whatsappLink } from '@/lib/whatsapp';
import { cn } from '@/lib/cn';
import type { Service, ServiceCategory } from '@/types/database';

const STORAGE_KEY = 'booking-draft';
const STEPS = ['Serviços', 'Profissional', 'Data e hora', 'Confirmação'];
const CATS: ServiceCategory[] = ['cabelo', 'barba', 'combo', 'tratamento'];

interface Draft {
  step: number;
  serviceIds: string[];
  barberId: string | null; // null = sem preferência
  day: string | null; // ISO
  slotMinutes: number | null;
  notes: string;
}

const emptyDraft: Draft = { step: 0, serviceIds: [], barberId: null, day: null, slotMinutes: null, notes: '' };

export default function Booking() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const settings = useShopSettings();
  const services = useServices();
  const barbers = usePublicBarbers();
  const vip = useVipClub();

  // Restaura rascunho (ex.: depois do login) ou usa parâmetros da URL
  const [draft, setDraft] = useState<Draft>(() => {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved) as Draft;
      } catch {
        /* ignora */
      }
    }
    return {
      ...emptyDraft,
      serviceIds: params.get('servico') ? [params.get('servico')!] : [],
      barberId: params.get('barbeiro'),
    };
  });
  useEffect(() => sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft)), [draft]);
  const patch = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }));

  const [useVip, setUseVip] = useState(false);
  const [useLoyalty, setUseLoyalty] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<{ id: string; start: Date; barberName: string } | null>(null);

  const selected = useMemo(
    () => (services.data ?? []).filter((s) => draft.serviceIds.includes(s.id)),
    [services.data, draft.serviceIds],
  );
  const totalMin = selected.reduce((n, s) => n + s.duration_min, 0);
  const totalPrice = selected.reduce((n, s) => n + Number(s.price), 0);

  // ----- Step 3: disponibilidade -----
  const allBarberIds = useMemo(() => (barbers.data ?? []).map((b) => b.id), [barbers.data]);
  const candidateIds = draft.barberId ? [draft.barberId] : allBarberIds;
  const schedules = useBarberSchedules(allBarberIds.length ? allBarberIds : undefined);
  const day = draft.day ? new Date(draft.day) : null;
  const dayFrom = useMemo(() => (day ? startOfDayLocal(day) : new Date(0)), [draft.day]); // eslint-disable-line react-hooks/exhaustive-deps
  const dayTo = useMemo(() => (day ? endOfDayLocal(day) : new Date(0)), [draft.day]); // eslint-disable-line react-hooks/exhaustive-deps
  const busy = useBusySlots(candidateIds, dayFrom, dayTo, !!day && draft.step >= 2);

  const slots: SlotOption[] = useMemo(() => {
    if (!day || !settings.data || !schedules.data || !busy.data) return [];
    return computeAvailableSlots({
      day,
      durationMin: totalMin,
      barberIds: candidateIds,
      schedules: schedules.data,
      busy: busy.data,
      settings: settings.data,
    });
  }, [day?.getTime(), settings.data, schedules.data, busy.data, totalMin, candidateIds.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  const maxDays = (settings.data?.max_advance_days ?? 30) + (vip.isActive ? settings.data?.vip_extra_days ?? 0 : 0);
  const days = useMemo(() => Array.from({ length: maxDays + 1 }, (_, i) => startOfDayLocal(addDays(new Date(), i))), [maxDays]);

  const chosenSlot = slots.find((s) => s.minutes === draft.slotMinutes) ?? null;
  const resolvedBarberId = chosenSlot ? draft.barberId ?? pickLeastBusy(chosenSlot.barberIds, busy.data ?? []) : null;
  const resolvedBarber = barbers.data?.find((b) => b.id === resolvedBarberId);

  // Rascunho restaurado com horário que deixou de existir => volta para a escolha de horário
  const slotsReady = !!day && !!busy.data && !!schedules.data && !!settings.data && !busy.loading;
  useEffect(() => {
    if (draft.step === 3 && slotsReady && !chosenSlot) {
      patch({ step: 2, slotMinutes: null });
      toast.info('O horário escolhido não está mais disponível. Selecione outro.');
    }
  }, [draft.step, slotsReady, chosenSlot]); // eslint-disable-line react-hooks/exhaustive-deps

  // ----- Step 4: VIP / fidelidade -----
  const plan = vip.subscription?.plan;
  const vipEligible =
    vip.isActive && !!plan && !!chosenSlot && plan.allowed_weekdays.includes(chosenSlot.start.getDay()) && vip.creditsLeft > 0;
  const vipCovered = useVip && vipEligible ? selected.filter((s) => plan!.included_categories.includes(s.category)) : [];
  const vipDiscount = vipCovered.reduce((n, s) => n + Number(s.price), 0);
  const loyaltyDiscount = useLoyalty && (profile?.loyalty_rewards ?? 0) > 0 ? Math.max(...selected.map((s) => Number(s.price)), 0) : 0;
  const finalPrice = Math.max(totalPrice - vipDiscount - loyaltyDiscount, 0);

  const canNext = [draft.serviceIds.length > 0, true, !!chosenSlot, true][draft.step];

  function toggleService(s: Service) {
    patch({
      serviceIds: draft.serviceIds.includes(s.id) ? draft.serviceIds.filter((x) => x !== s.id) : [...draft.serviceIds, s.id],
      slotMinutes: null,
    });
  }

  async function confirm() {
    if (!user) {
      toast.info('Entre ou crie sua conta para confirmar. Seu agendamento ficará salvo.');
      navigate('/entrar', { state: { from: '/agendar' } });
      return;
    }
    if (!chosenSlot) return;
    setSubmitting(true);
    try {
      const id = await appointmentActions.create({
        serviceIds: draft.serviceIds,
        startsAt: chosenSlot.start,
        barberId: resolvedBarberId,
        notes: draft.notes,
        useVip: useVip && vipEligible,
        useLoyalty: loyaltyDiscount > 0,
      });
      sessionStorage.removeItem(STORAGE_KEY);
      setDone({ id, start: chosenSlot.start, barberName: resolvedBarber?.full_name ?? 'Profissional' });
      toast.success('Agendamento confirmado!');
    } catch (e) {
      toast.error(friendlyError(e));
      busy.refetch(); // o horário pode ter sido ocupado por outra pessoa
    } finally {
      setSubmitting(false);
    }
  }

  // ----- Tela de sucesso -----
  if (done) {
    const msg =
      `Olá! Acabei de agendar pelo site:\n` +
      `📅 ${fmtDateTime(done.start)}\n✂️ ${selected.map((s) => s.name).join(' + ')}\n💈 ${done.barberName}\n` +
      `💰 ${money(finalPrice)}\n👤 ${profile?.full_name ?? ''}\nCódigo: ${done.id.slice(0, 8).toUpperCase()}`;
    return (
      <div className="container-app grid min-h-[70vh] place-items-center py-16">
        <div className="card w-full max-w-md p-8 text-center">
          <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-400" />
          <h1 className="mt-4 font-display text-3xl font-bold">Horário reservado!</h1>
          <p className="mt-2 text-zinc-400">
            {fmtDateTime(done.start)} com <strong className="text-zinc-100">{done.barberName}</strong>
          </p>
          <div className="mt-8 space-y-3">
            <a href={whatsappLink(settings.data?.whatsapp, msg)} target="_blank" rel="noreferrer" className="block">
              <Button className="w-full bg-emerald-500 text-white shadow-none hover:bg-emerald-400" size="lg">
                <MessageCircle className="h-5 w-5" /> Enviar comprovante no WhatsApp
              </Button>
            </a>
            <Link to="/cliente" className="block">
              <Button variant="secondary" className="w-full">Ver meus agendamentos</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-app pb-36 pt-8 sm:pt-12">
      {/* Stepper */}
      <ol className="mb-8 grid grid-cols-4 gap-2">
        {STEPS.map((label, i) => (
          <li key={label}>
            <button
              disabled={i > draft.step}
              onClick={() => patch({ step: i })}
              className="w-full text-left disabled:cursor-default"
            >
              <div className={cn('h-1 rounded-full transition', i <= draft.step ? 'bg-gold' : 'bg-ink-500')} />
              <p className={cn('mt-2 hidden text-xs sm:block', i === draft.step ? 'font-semibold text-gold' : 'text-zinc-500')}>
                {i + 1}. {label}
              </p>
            </button>
          </li>
        ))}
      </ol>
      <h1 className="font-display text-2xl font-bold sm:text-3xl">{STEPS[draft.step]}</h1>

      {/* STEP 1 — Serviços */}
      {draft.step === 0 && (
        <div className="mt-6 space-y-8">
          {services.loading && <Skeleton className="h-64" />}
          {CATS.map((cat) => {
            const list = services.data?.filter((s) => s.category === cat) ?? [];
            if (!list.length) return null;
            return (
              <div key={cat}>
                <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">{CATEGORY_LABEL[cat]}</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {list.map((s) => {
                    const on = draft.serviceIds.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        onClick={() => toggleService(s)}
                        aria-pressed={on}
                        className={cn('card flex items-center gap-4 p-4 text-left transition', on ? 'border-gold/60 bg-gold/5' : 'hover:border-white/15')}
                      >
                        <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-md border', on ? 'border-gold bg-gold text-ink' : 'border-white/20')}>
                          {on && <Check className="h-4 w-4" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{s.name}</span>
                          <span className="mt-0.5 flex items-center gap-1 text-xs text-zinc-400">
                            <Clock className="h-3 w-3" /> {duration(s.duration_min)}
                          </span>
                        </span>
                        <span className="font-semibold tabular-nums text-gold">{money(s.price)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {!services.loading && !services.data?.length && <EmptyState icon={Scissors} title="Nenhum serviço disponível" />}
        </div>
      )}

      {/* STEP 2 — Profissional */}
      {draft.step === 1 && (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <button
            onClick={() => patch({ barberId: null, slotMinutes: null })}
            className={cn('card flex items-center gap-4 p-4 text-left', draft.barberId === null ? 'border-gold/60 bg-gold/5' : 'hover:border-white/15')}
          >
            <span className="grid h-14 w-14 place-items-center rounded-full bg-gold/10 text-gold">
              <Shuffle className="h-6 w-6" />
            </span>
            <span>
              <span className="block font-semibold">Sem preferência</span>
              <span className="text-sm text-zinc-400">Primeiro profissional disponível</span>
            </span>
          </button>
          {barbers.loading && Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[88px]" />)}
          {barbers.data?.map((b) => (
            <button
              key={b.id}
              onClick={() => patch({ barberId: b.id, slotMinutes: null })}
              className={cn('card flex items-center gap-4 p-4 text-left', draft.barberId === b.id ? 'border-gold/60 bg-gold/5' : 'hover:border-white/15')}
            >
              <Avatar src={b.avatar_url} name={b.full_name} size={56} />
              <span className="min-w-0">
                <span className="block truncate font-semibold">{b.full_name}</span>
                <span className="block truncate text-sm text-zinc-400">{b.specialty ?? 'Barbeiro'}</span>
                {b.reviews_count > 0 && (
                  <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-zinc-300">
                    <Star className="h-3 w-3 fill-gold text-gold" /> {Number(b.rating).toFixed(1)} ({b.reviews_count})
                  </span>
                )}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* STEP 3 — Data e hora */}
      {draft.step === 2 && (
        <div className="mt-6">
          {vip.isActive && (
            <p className="mb-4 inline-flex items-center gap-2 text-xs text-gold">
              <Crown className="h-4 w-4" /> Membro VIP: agenda liberada para {maxDays} dias.
            </p>
          )}
          <div className="scrollbar-thin -mx-4 flex gap-2 overflow-x-auto px-4 pb-3">
            {days.map((d) => {
              const closed = settings.data?.opening_hours[String(d.getDay())]?.closed;
              const active = draft.day && startOfDayLocal(new Date(draft.day)).getTime() === d.getTime();
              return (
                <button
                  key={d.toISOString()}
                  disabled={closed}
                  onClick={() => patch({ day: d.toISOString(), slotMinutes: null })}
                  className={cn(
                    'flex w-16 shrink-0 flex-col items-center rounded-2xl border py-3 transition',
                    active ? 'border-gold bg-gold text-ink' : 'border-white/10 bg-ink-700 hover:border-gold/40',
                    closed && 'cursor-not-allowed opacity-30',
                  )}
                >
                  <span className="text-[11px] uppercase">{WEEKDAYS_SHORT[d.getDay()]}</span>
                  <span className="text-xl font-bold">{d.getDate()}</span>
                  <span className="text-[10px] opacity-70">{d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-6">
            {!draft.day ? (
              <EmptyState icon={CalendarDays} title="Escolha um dia" description="Mostraremos apenas os horários realmente livres." />
            ) : busy.loading || schedules.loading ? (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
                {Array.from({ length: 16 }).map((_, i) => (
                  <Skeleton key={i} className="h-11" />
                ))}
              </div>
            ) : slots.length === 0 ? (
              <EmptyState icon={Clock} title="Sem horários livres neste dia" description="Tente outro dia ou escolha 'Sem preferência' de profissional." />
            ) : (
              <SlotGrid slots={slots} selected={draft.slotMinutes} onSelect={(m) => patch({ slotMinutes: m })} />
            )}
          </div>
        </div>
      )}

      {draft.step === 3 && !chosenSlot && <Skeleton className="mt-6 h-72" />}

      {/* STEP 4 — Confirmação */}
      {draft.step === 3 && chosenSlot && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            <div className="card divide-y divide-white/5">
              <Row icon={CalendarDays} label="Quando" value={fmtDateTime(chosenSlot.start)} />
              <Row icon={User} label="Profissional" value={resolvedBarber?.full_name ?? '—'} />
              <Row icon={Clock} label="Duração" value={duration(totalMin)} />
              <div className="p-4">
                <p className="mb-2 flex items-center gap-2 text-sm text-zinc-400">
                  <Scissors className="h-4 w-4" /> Serviços
                </p>
                <ul className="space-y-1.5 text-sm">
                  {selected.map((s) => (
                    <li key={s.id} className="flex justify-between">
                      <span>{s.name}</span>
                      <span className={cn('tabular-nums', vipCovered.includes(s) && 'text-zinc-500 line-through')}>{money(s.price)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {(vip.isActive || (profile?.loyalty_rewards ?? 0) > 0) && (
              <div className="card space-y-4 p-4">
                {vip.isActive && (
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="flex items-center gap-2 font-medium">
                        <Crown className="h-4 w-4 text-gold" /> Usar Clube VIP
                      </p>
                      <p className="text-xs text-zinc-400">
                        {vipEligible
                          ? `${plan?.name} · ${vip.creditsLeft === Infinity ? 'ilimitado' : `${vip.creditsLeft} crédito(s)`}`
                          : 'Seu plano não cobre este dia ou os créditos acabaram.'}
                      </p>
                    </div>
                    <Toggle checked={useVip && vipEligible} onChange={setUseVip} disabled={!vipEligible} />
                  </div>
                )}
                {(profile?.loyalty_rewards ?? 0) > 0 && (
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="flex items-center gap-2 font-medium">
                        <Gift className="h-4 w-4 text-gold" /> Resgatar fidelidade
                      </p>
                      <p className="text-xs text-zinc-400">{profile?.loyalty_rewards} recompensa(s): serviço mais caro grátis</p>
                    </div>
                    <Toggle checked={useLoyalty} onChange={setUseLoyalty} />
                  </div>
                )}
              </div>
            )}

            <Textarea
              label="Observações"
              placeholder="Ex.: quero manter o comprimento em cima, alergia a algum produto..."
              value={draft.notes}
              maxLength={500}
              onChange={(e) => patch({ notes: e.target.value })}
            />
          </div>

          <aside className="card h-fit space-y-3 p-5 lg:sticky lg:top-24">
            <h3 className="font-semibold">Resumo</h3>
            <Line label="Subtotal" value={money(totalPrice)} />
            {vipDiscount > 0 && <Line label="Clube VIP" value={`- ${money(vipDiscount)}`} accent />}
            {loyaltyDiscount > 0 && <Line label="Fidelidade" value={`- ${money(loyaltyDiscount)}`} accent />}
            <div className="flex items-baseline justify-between border-t border-white/5 pt-3">
              <span className="text-zinc-400">Total</span>
              <span className="text-2xl font-bold tabular-nums text-gold">{money(finalPrice)}</span>
            </div>
            <p className="text-xs text-zinc-500">Pagamento no local (Pix, cartão ou dinheiro). Cancelamento gratuito até {Math.round((settings.data?.cancel_advance_min ?? 120) / 60)}h antes.</p>
            <Button className="w-full" size="lg" loading={submitting} onClick={confirm}>
              {user ? 'Confirmar agendamento' : 'Entrar para confirmar'}
            </Button>
          </aside>
        </div>
      )}

      {/* Barra inferior fixa (mobile-first) */}
      {draft.step < 3 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-ink-800/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
          <div className="container-app flex items-center gap-3 py-3">
            {draft.step > 0 && (
              <Button variant="secondary" size="icon" className="h-12 w-12" onClick={() => patch({ step: draft.step - 1 })} aria-label="Voltar">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-lg font-bold tabular-nums">{money(totalPrice)}</p>
              <p className="truncate text-xs text-zinc-400">
                {selected.length ? `${selected.length} serviço(s) · ${duration(totalMin)}` : 'Nenhum serviço selecionado'}
                {chosenSlot && ` · ${chosenSlot.start.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`}
              </p>
            </div>
            <Button size="lg" disabled={!canNext} onClick={() => patch({ step: draft.step + 1 })}>
              Continuar <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
      {draft.step === 3 && (
        <button onClick={() => patch({ step: 2 })} className="mt-6 inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-gold">
          <ArrowLeft className="h-4 w-4" /> Alterar horário
        </button>
      )}
    </div>
  );
}

function SlotGrid({ slots, selected, onSelect }: { slots: SlotOption[]; selected: number | null; onSelect: (m: number) => void }) {
  const groups = [
    { label: 'Manhã', items: slots.filter((s) => s.minutes < 12 * 60) },
    { label: 'Tarde', items: slots.filter((s) => s.minutes >= 12 * 60 && s.minutes < 18 * 60) },
    { label: 'Noite', items: slots.filter((s) => s.minutes >= 18 * 60) },
  ].filter((g) => g.items.length);

  return (
    <div className="space-y-6">
      {groups.map((g) => (
        <div key={g.label}>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">{g.label}</p>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
            {g.items.map((s) => (
              <button
                key={s.minutes}
                onClick={() => onSelect(s.minutes)}
                className={cn(
                  'h-11 rounded-xl border text-sm font-medium tabular-nums transition',
                  selected === s.minutes ? 'border-gold bg-gold text-ink' : 'border-white/10 bg-ink-700 hover:border-gold/50',
                )}
              >
                {s.start.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Row({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 p-4 text-sm">
      <span className="flex items-center gap-2 text-zinc-400">
        <Icon className="h-4 w-4" /> {label}
      </span>
      <span className="text-right font-medium capitalize">{value}</span>
    </div>
  );
}

function Line({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-zinc-400">{label}</span>
      <span className={cn('tabular-nums', accent && 'text-emerald-400')}>{value}</span>
    </div>
  );
}
