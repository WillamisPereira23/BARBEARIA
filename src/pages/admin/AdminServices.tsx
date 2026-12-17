import { useState } from 'react';
import { toast } from 'sonner';
import { Pencil, Plus, Scissors } from 'lucide-react';
import { PageHeader } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/Button';
import { Badge, EmptyState, SkeletonList } from '@/components/ui/Feedback';
import { Input, Select, Textarea, Toggle } from '@/components/ui/Field';
import { ImageUpload } from '@/components/ui/ImageUpload';
import { Modal } from '@/components/ui/Modal';
import { useServices } from '@/hooks/useShopData';
import { friendlyError, supabase } from '@/lib/supabase';
import { CATEGORY_LABEL, duration, money } from '@/lib/format';
import type { Service, ServiceCategory } from '@/types/database';

const empty: Partial<Service> = { name: '', description: '', category: 'cabelo', duration_min: 30, price: 0, is_active: true, sort_order: 0, image_url: null };

export default function AdminServices() {
  const { data, loading, refetch } = useServices(true);
  const [editing, setEditing] = useState<Partial<Service> | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!editing?.name || !editing.duration_min) return toast.error('Preencha nome e duração.');
    setSaving(true);
    const { id, ...rest } = editing;
    const payload = { ...rest, price: Number(rest.price), duration_min: Number(rest.duration_min), sort_order: Number(rest.sort_order ?? 0) };
    const { error } = id ? await supabase.from('services').update(payload).eq('id', id) : await supabase.from('services').insert(payload);
    setSaving(false);
    if (error) return toast.error(friendlyError(error));
    toast.success(id ? 'Serviço atualizado' : 'Serviço criado');
    setEditing(null);
    refetch();
  }

  async function toggle(s: Service) {
    const { error } = await supabase.from('services').update({ is_active: !s.is_active }).eq('id', s.id);
    if (error) return toast.error(friendlyError(error));
    toast.success(s.is_active ? 'Serviço desativado' : 'Serviço ativado');
    refetch();
  }

  return (
    <>
      <PageHeader title="Serviços & combos" description="Defina preço, duração e o que aparece no agendamento." actions={<Button onClick={() => setEditing({ ...empty })}><Plus className="h-4 w-4" /> Novo serviço</Button>} />

      {loading && !data ? (
        <SkeletonList rows={4} className="h-16" />
      ) : !data?.length ? (
        <EmptyState icon={Scissors} title="Nenhum serviço" action={<Button onClick={() => setEditing({ ...empty })}>Criar o primeiro</Button>} />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-zinc-500">
              <tr className="border-b border-white/5">
                <th className="p-4">Serviço</th><th className="p-4">Categoria</th><th className="p-4">Duração</th><th className="p-4 text-right">Preço</th><th className="p-4">Ativo</th><th className="p-4" />
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {data.map((s) => (
                <tr key={s.id} className={s.is_active ? '' : 'opacity-50'}>
                  <td className="p-4">
                    <p className="font-medium">{s.name}</p>
                    <p className="line-clamp-1 text-xs text-zinc-500">{s.description}</p>
                  </td>
                  <td className="p-4"><Badge>{CATEGORY_LABEL[s.category]}</Badge></td>
                  <td className="p-4 tabular-nums">{duration(s.duration_min)}</td>
                  <td className="p-4 text-right font-semibold tabular-nums">{money(s.price)}</td>
                  <td className="p-4"><Toggle checked={s.is_active} onChange={() => toggle(s)} /></td>
                  <td className="p-4 text-right">
                    <Button variant="ghost" size="icon" onClick={() => setEditing(s)} aria-label="Editar"><Pencil className="h-4 w-4" /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Editar serviço' : 'Novo serviço'} footer={<Button loading={saving} onClick={save}>Salvar</Button>}>
        {editing && (
          <div className="space-y-4">
            <Input label="Nome" value={editing.name ?? ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            <Textarea label="Descrição" value={editing.description ?? ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Select label="Categoria" value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value as ServiceCategory })}>
                {Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
              <Input label="Duração (min)" type="number" min={5} step={5} value={editing.duration_min ?? 30} onChange={(e) => setEditing({ ...editing, duration_min: Number(e.target.value) })} />
              <Input label="Preço (R$)" type="number" min={0} step={0.5} value={editing.price ?? 0} onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })} />
              <Input label="Ordem" type="number" value={editing.sort_order ?? 0} onChange={(e) => setEditing({ ...editing, sort_order: Number(e.target.value) })} />
            </div>
            <ImageUpload bucket="catalog" value={editing.image_url} onChange={(url) => setEditing({ ...editing, image_url: url })} />
            <Toggle checked={!!editing.is_active} onChange={(v) => setEditing({ ...editing, is_active: v })} label="Disponível para agendamento" />
          </div>
        )}
      </Modal>
    </>
  );
}
