import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { CalendarPlus, CalendarX2, Clock, Crown, History, MessageCircle, Star } from 'lucide-react';
import { PageHeader } from '@/components/layout/DashboardLayout';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState, SkeletonList } from '@/components/ui/Feedback';
import { Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAuth } from '@/hooks/useAuth';
import { appointmentActions, useAppointments } from '@/hooks/useAppointments';
import { useShopSettings } from '@/hooks/useShopData';
import { duration, fmtDateTime, fromNow, money } from '@/lib/format';
import { friendlyError } from '@/lib/supabase';
import { whatsappLink } from '@/lib/whatsapp';
import { cn } from '@/lib/cn';
import type { Appointment } from '@/types/database';

const hasReview = (a: Appointment) => (Array.isArray(a.review) ? a.review.length > 0 : !!a.review);

export default function ClientAppointments() {
  const { user } = useAuth();
  const { data: settings } = useShopSettings();
  const { data, loading, refetch } = useAppointments({ clientId: user?.id, ascending: false, realtime: true }, !!user);
  const [tab, setTab] = useState<'proximos' | 'historico'>('proximos');
  const [reviewing, setReviewing] = useState<Appointment | null>(null);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const [busy, setBusy] = useState(false);

  const now = Date.now();
  const upcoming = useMemo(
    () => (data ?? []).filter((a) => ['agendado', 'em_atendimento'].includes(a.status) && new Date(a.ends_at).getTime() > now).reverse(),
    [data, now],
  );
  const history = useMemo(() => (data ?? []).filter((a) => !upcoming.includes(a)), [data, upcoming]);
  const list = tab === 'proximos' ? upcoming : history;

  async function doCancel() {
    if (!cancelling) return;
    setBusy(true);
    try {
      await appointmentActions.cancel(cancelling.id);
      toast.success('Agendamento cancelado.');
      setCancelling(null);
      refetch();
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Meus agendamentos"
        description="Acompanhe seus horários e o histórico de atendimentos."
        actions={
          <Link to="/agendar">
            <Button>
              <CalendarPlus className="h-4 w-4" /> Novo agendamento
            </Button>
          </Link>
        }
      />

      <div className="mb-5 inline-flex rounded-xl border border-white/10 bg-ink-700 p-1">
        {(['proximos', 'historico'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn('rounded-lg px-4 py-2 text-sm transition', tab === t ? 'bg-gold font-semibold text-ink' : 'text-zinc-400 hover:text-white')}
          >
            {t === 'proximos' ? `Próximos (${upcoming.length})` : 'Histórico'}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <SkeletonList rows={3} className="h-28" />
      ) : list.length === 0 ? (
        tab === 'proximos' ? (
          <EmptyState
            icon={CalendarX2}
            title="Nenhum horário marcado"
            description="Que tal dar um trato no visual? Leva menos de 1 minuto."
            action={
              <Link to="/agendar">
                <Button>Agendar agora</Button>
              </Link>
            }
          />
        ) : (
          <EmptyState icon={History} title="Sem histórico ainda" description="Seus atendimentos concluídos aparecerão aqui." />
        )
      ) : (
        <div className="space-y-3">
          {list.map((a) => (
            <article key={a.id} className="card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Avatar src={a.barber?.avatar_url} name={a.barber?.full_name} size={44} />
                  <div>
                    <p className="font-semibold capitalize">{fmtDateTime(a.starts_at)}</p>
                    <p className="text-sm text-zinc-400">
                      com {a.barber?.full_name ?? 'Profissional'} {tab === 'proximos' && `· ${fromNow(a.starts_at)}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {a.used_vip && (
                    <span className="inline-flex items-center gap-1 text-xs text-gold">
                      <Crown className="h-3.5 w-3.5" /> VIP
                    </span>
                  )}
                  <StatusBadge status={a.status} />
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-white/5 pt-4">
                <div className="text-sm">
                  <p className="text-zinc-300">{a.items?.map((i) => (i.quantity > 1 ? `${i.quantity}x ${i.name}` : i.name)).join(' + ')}</p>
                  <p className="mt-1 flex items-center gap-3 text-xs text-zinc-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {duration(a.total_duration)}
                    </span>
                    <span className="font-semibold text-zinc-200">{money(a.total_price)}</span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {a.status === 'agendado' && (
                    <>
                      <a
                        href={whatsappLink(settings?.whatsapp, `Olá! Sobre meu horário de ${fmtDateTime(a.starts_at)} (código ${a.id.slice(0, 8).toUpperCase()}).`)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Button variant="ghost" size="sm">
                          <MessageCircle className="h-4 w-4" /> WhatsApp
                        </Button>
                      </a>
                      <Button variant="danger" size="sm" onClick={() => setCancelling(a)}>
                        Cancelar
                      </Button>
                    </>
                  )}
                  {a.status === 'concluido' && !hasReview(a) && (
                    <Button variant="outline" size="sm" onClick={() => setReviewing(a)}>
                      <Star className="h-4 w-4" /> Avaliar
                    </Button>
                  )}
                  {['concluido', 'cancelado', 'no_show'].includes(a.status) && (
                    <Link to={`/agendar?barbeiro=${a.barber_id}${a.items?.[0]?.service_id ? `&servico=${a.items[0].service_id}` : ''}`}>
                      <Button variant="secondary" size="sm">Agendar de novo</Button>
                    </Link>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={!!cancelling}
        onClose={() => setCancelling(null)}
        title="Cancelar agendamento?"
        description={cancelling ? fmtDateTime(cancelling.starts_at) : ''}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCancelling(null)}>Manter</Button>
            <Button variant="danger" loading={busy} onClick={doCancel}>Sim, cancelar</Button>
          </>
        }
      >
        <p className="text-sm text-zinc-400">
          Cancelamentos são permitidos até {Math.round((settings?.cancel_advance_min ?? 120) / 60)}h antes do horário. Créditos VIP e recompensas usadas serão devolvidos.
        </p>
      </Modal>

      <ReviewModal appointment={reviewing} onClose={() => setReviewing(null)} onDone={refetch} />
    </>
  );
}

function ReviewModal({ appointment, onClose, onDone }: { appointment: Appointment | null; onClose: () => void; onDone: () => void }) {
  const { user } = useAuth();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!appointment || !user) return;
    setLoading(true);
    try {
      await appointmentActions.review(appointment, user.id, rating, comment);
      toast.success('Obrigado pela avaliação!');
      onClose();
      onDone();
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={!!appointment}
      onClose={onClose}
      title="Como foi seu atendimento?"
      description={appointment?.barber?.full_name}
      size="sm"
      footer={<Button loading={loading} onClick={submit}>Enviar avaliação</Button>}
    >
      <div className="flex justify-center gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} onClick={() => setRating(n)} aria-label={`${n} estrelas`}>
            <Star className={cn('h-9 w-9 transition', n <= rating ? 'fill-gold text-gold' : 'text-zinc-600')} />
          </button>
        ))}
      </div>
      <Textarea className="mt-5" placeholder="Conte como foi (opcional)" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} />
    </Modal>
  );
}
