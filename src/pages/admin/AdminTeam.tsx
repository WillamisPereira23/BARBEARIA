import { useState } from 'react';
import { toast } from 'sonner';
import { Clock, Search, UserPlus, Users } from 'lucide-react';
import { PageHeader } from '@/components/layout/DashboardLayout';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Badge, EmptyState, SkeletonList } from '@/components/ui/Feedback';
import { Input, Select, Toggle } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { useBarberSchedules, useStaff } from '@/hooks/useShopData';
import { friendlyError, supabase } from '@/lib/supabase';
import { WEEKDAYS } from '@/lib/format';
import type { BarberSchedule, Profile, UserRole } from '@/types/database';

export default function AdminTeam() {
  const staff = useStaff(true);
  const [editing, setEditing] = useState<Profile | null>(null);
  const [scheduleFor, setScheduleFor] = useState<Profile | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);

  return (
    <>
      <PageHeader
        title="Equipe & comissões"
        description="Profissionais, jornadas de trabalho e percentuais de comissão."
        actions={
          <Button onClick={() => setInviteOpen(true)}>
            <UserPlus className="h-4 w-4" /> Adicionar profissional
          </Button>
        }
      />

      {staff.loading && !staff.data ? (
        <SkeletonList rows={3} />
      ) : !staff.data?.length ? (
        <EmptyState icon={Users} title="Nenhum profissional" description="Peça para o barbeiro criar uma conta e promova-o aqui pelo e-mail." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {staff.data.map((p) => (
            <div key={p.id} className="card flex flex-wrap items-center gap-4 p-4">
              <Avatar src={p.avatar_url} name={p.full_name} size={48} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 font-semibold">
                  {p.full_name} {!p.is_active && <Badge tone="red">inativo</Badge>}
                </p>
                <p className="truncate text-sm text-zinc-400">{p.specialty ?? p.email}</p>
                <p className="mt-1 text-xs text-zinc-500">
                  <Badge tone={p.role === 'admin' ? 'gold' : 'blue'}>{p.role}</Badge> · Serviços {p.commission_service_pct}% · Produtos {p.commission_product_pct}%
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => setScheduleFor(p)}>
                  <Clock className="h-4 w-4" /> Jornada
                </Button>
                <Button variant="outline" size="sm" onClick={() => setEditing(p)}>Editar</Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && <EditMemberModal member={editing} onClose={() => setEditing(null)} onSaved={staff.refetch} />}
      {scheduleFor && <ScheduleModal member={scheduleFor} onClose={() => setScheduleFor(null)} />}
      <InviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} onDone={staff.refetch} />
    </>
  );
}

function InviteModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [found, setFound] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(false);

  async function search() {
    setLoading(true);
    const { data, error } = await supabase.from('profiles').select('*').ilike('email', email.trim()).maybeSingle();
    setLoading(false);
    if (error) return toast.error(friendlyError(error));
    if (!data) return toast.error('Nenhuma conta com este e-mail. Peça para a pessoa se cadastrar no site primeiro.');
    setFound(data as Profile);
  }

  async function promote() {
    if (!found) return;
    const { error } = await supabase.from('profiles').update({ role: 'barbeiro', is_active: true }).eq('id', found.id);
    if (error) return toast.error(friendlyError(error));
    toast.success(`${found.full_name} agora faz parte da equipe!`);
    setFound(null);
    setEmail('');
    onDone();
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title="Adicionar profissional" description="O profissional deve criar uma conta no site. Depois, promova pelo e-mail." size="sm">
      <div className="flex gap-2">
        <Input placeholder="email@exemplo.com" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="flex-1" />
        <Button variant="secondary" onClick={search} loading={loading} aria-label="Buscar">
          <Search className="h-4 w-4" />
        </Button>
      </div>
      {found && (
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-white/10 p-3">
          <Avatar src={found.avatar_url} name={found.full_name} />
          <div className="flex-1">
            <p className="font-medium">{found.full_name}</p>
            <p className="text-xs text-zinc-500">Atual: {found.role}</p>
          </div>
          <Button size="sm" onClick={promote} disabled={found.role !== 'cliente'}>
            {found.role === 'cliente' ? 'Promover' : 'Já é equipe'}
          </Button>
        </div>
      )}
    </Modal>
  );
}

function EditMemberModal({ member, onClose, onSaved }: { member: Profile; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    role: member.role,
    commission_service_pct: member.commission_service_pct,
    commission_product_pct: member.commission_product_pct,
    is_active: member.is_active,
    specialty: member.specialty ?? '',
  });
  const [loading, setLoading] = useState(false);

  async function save() {
    setLoading(true);
    const { error } = await supabase.from('profiles').update({ ...form, specialty: form.specialty || null }).eq('id', member.id);
    setLoading(false);
    if (error) return toast.error(friendlyError(error));
    toast.success('Profissional atualizado');
    onSaved();
    onClose();
  }

  return (
    <Modal open onClose={onClose} title={member.full_name} footer={<Button loading={loading} onClick={save}>Salvar</Button>}>
      <div className="space-y-4">
        <Select label="Cargo" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}>
          <option value="barbeiro">Barbeiro</option>
          <option value="admin">Administrador</option>
          <option value="cliente">Remover da equipe (cliente)</option>
        </Select>
        <Input label="Especialidade" value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Comissão serviços (%)" type="number" min={0} max={100} step={0.5} value={form.commission_service_pct} onChange={(e) => setForm({ ...form, commission_service_pct: Number(e.target.value) })} />
          <Input label="Comissão produtos (%)" type="number" min={0} max={100} step={0.5} value={form.commission_product_pct} onChange={(e) => setForm({ ...form, commission_product_pct: Number(e.target.value) })} />
        </div>
        <Toggle checked={form.is_active} onChange={(v) => setForm({ ...form, is_active: v })} label="Ativo (aparece no agendamento)" />
      </div>
    </Modal>
  );
}

function ScheduleModal({ member, onClose }: { member: Profile; onClose: () => void }) {
  const { data, loading, refetch } = useBarberSchedules([member.id]);
  const [rows, setRows] = useState<Record<number, Partial<BarberSchedule>>>({});
  const [saving, setSaving] = useState(false);

  const get = (wd: number): Partial<BarberSchedule> => ({
    weekday: wd,
    start_time: '09:00',
    end_time: '19:00',
    lunch_start: '12:00',
    lunch_end: '13:00',
    is_day_off: wd === 0,
    ...data?.find((s) => s.weekday === wd),
    ...rows[wd],
  });
  const set = (wd: number, patch: Partial<BarberSchedule>) => setRows((r) => ({ ...r, [wd]: { ...r[wd], ...patch } }));

  async function save() {
    setSaving(true);
    const payload = [0, 1, 2, 3, 4, 5, 6].map((wd) => {
      const r = get(wd);
      return {
        barber_id: member.id,
        weekday: wd,
        start_time: r.start_time?.slice(0, 5),
        end_time: r.end_time?.slice(0, 5),
        lunch_start: r.lunch_start ? r.lunch_start.slice(0, 5) : null,
        lunch_end: r.lunch_end ? r.lunch_end.slice(0, 5) : null,
        is_day_off: !!r.is_day_off,
      };
    });
    const { error } = await supabase.from('barber_schedules').upsert(payload, { onConflict: 'barber_id,weekday' });
    setSaving(false);
    if (error) return toast.error(friendlyError(error));
    toast.success('Jornada salva');
    refetch();
    onClose();
  }

  return (
    <Modal open onClose={onClose} title={`Jornada — ${member.full_name}`} size="lg" footer={<Button loading={saving} onClick={save}>Salvar jornada</Button>}>
      {loading ? (
        <SkeletonList rows={7} className="h-12" />
      ) : (
        <div className="space-y-2">
          <div className="hidden grid-cols-[110px_80px_1fr_1fr_1fr_1fr] gap-2 px-1 text-xs text-zinc-500 sm:grid">
            <span>Dia</span><span>Folga</span><span>Início</span><span>Fim</span><span>Almoço de</span><span>Almoço até</span>
          </div>
          {[1, 2, 3, 4, 5, 6, 0].map((wd) => {
            const r = get(wd);
            return (
              <div key={wd} className="grid grid-cols-2 items-center gap-2 rounded-xl bg-ink-800 p-2 sm:grid-cols-[110px_80px_1fr_1fr_1fr_1fr]">
                <span className="text-sm font-medium">{WEEKDAYS[wd]}</span>
                <Toggle checked={!!r.is_day_off} onChange={(v) => set(wd, { is_day_off: v })} />
                <input type="time" className="input py-2" disabled={!!r.is_day_off} value={r.start_time?.slice(0, 5) ?? ''} onChange={(e) => set(wd, { start_time: e.target.value })} />
                <input type="time" className="input py-2" disabled={!!r.is_day_off} value={r.end_time?.slice(0, 5) ?? ''} onChange={(e) => set(wd, { end_time: e.target.value })} />
                <input type="time" className="input py-2" disabled={!!r.is_day_off} value={r.lunch_start?.slice(0, 5) ?? ''} onChange={(e) => set(wd, { lunch_start: e.target.value || null })} />
                <input type="time" className="input py-2" disabled={!!r.is_day_off} value={r.lunch_end?.slice(0, 5) ?? ''} onChange={(e) => set(wd, { lunch_end: e.target.value || null })} />
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
