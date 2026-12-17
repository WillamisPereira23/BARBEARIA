import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { KeyRound, Plus, Save, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Feedback';
import { Input, Textarea, Toggle } from '@/components/ui/Field';
import { ImageUpload } from '@/components/ui/ImageUpload';
import { useShopSettings } from '@/hooks/useShopData';
import { unwrap, useQuery } from '@/hooks/useQuery';
import { friendlyError, supabase } from '@/lib/supabase';
import { onlyDigits, WEEKDAYS } from '@/lib/format';
import type { ShopSettings } from '@/types/database';

export default function AdminSettings() {
  const { data, loading, refetch } = useShopSettings();
  const [form, setForm] = useState<ShopSettings | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (data) setForm(data); }, [data]);

  const set = <K extends keyof ShopSettings>(k: K, v: ShopSettings[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const setDay = (wd: number, patch: Partial<ShopSettings['opening_hours'][string]>) =>
    setForm((f) => (f ? { ...f, opening_hours: { ...f.opening_hours, [wd]: { ...f.opening_hours[String(wd)], ...patch } } } : f));

  async function save() {
    if (!form) return;
    setSaving(true);
    const { id: _id, ...payload } = form;
    const { error } = await supabase.from('shop_settings').update({ ...payload, whatsapp: form.whatsapp ? onlyDigits(form.whatsapp) : null, updated_at: new Date().toISOString() }).eq('id', 1);
    setSaving(false);
    if (error) return toast.error(friendlyError(error));
    toast.success('Configurações salvas');
    refetch();
  }

  if (loading || !form) return <Skeleton className="h-[600px]" />;

  return (
    <>
      <PageHeader title="Configurações" description="Dados da barbearia, horários e regras de agendamento." actions={<Button onClick={save} loading={saving}><Save className="h-4 w-4" /> Salvar</Button>} />

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="card space-y-4 p-5">
          <h2 className="font-semibold">Dados e contato</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Nome da barbearia" value={form.name} onChange={(e) => set('name', e.target.value)} />
            <Input label="Instagram" value={form.instagram ?? ''} onChange={(e) => set('instagram', e.target.value)} />
            <Input label="Telefone" value={form.phone ?? ''} onChange={(e) => set('phone', e.target.value)} />
            <Input label="WhatsApp (com DDI)" placeholder="5511999999999" value={form.whatsapp ?? ''} onChange={(e) => set('whatsapp', e.target.value)} />
            <Input label="E-mail" value={form.email ?? ''} onChange={(e) => set('email', e.target.value)} />
            <Input label="Fuso horário" value={form.timezone} onChange={(e) => set('timezone', e.target.value)} />
          </div>
          <Textarea label="Slogan" value={form.tagline ?? ''} onChange={(e) => set('tagline', e.target.value)} />
          <Input label="Endereço" value={form.address ?? ''} onChange={(e) => set('address', e.target.value)} />
          <Input label="Link do Google Maps" value={form.maps_url ?? ''} onChange={(e) => set('maps_url', e.target.value)} />
          <div>
            <p className="label">Imagem de destaque (hero)</p>
            <ImageUpload bucket="catalog" value={form.hero_image_url} onChange={(url) => set('hero_image_url', url)} />
          </div>
        </section>

        <div className="space-y-5">
          <section className="card p-5">
            <h2 className="mb-4 font-semibold">Horário de funcionamento</h2>
            <div className="space-y-2">
              {[1, 2, 3, 4, 5, 6, 0].map((wd) => {
                const d = form.opening_hours[String(wd)] ?? { open: '09:00', close: '19:00', closed: true };
                return (
                  <div key={wd} className="grid grid-cols-[90px_auto_1fr_1fr] items-center gap-2 rounded-xl bg-ink-800 p-2">
                    <span className="text-sm">{WEEKDAYS[wd]}</span>
                    <Toggle checked={!d.closed} onChange={(v) => setDay(wd, { closed: !v })} />
                    <input type="time" className="input py-2" disabled={d.closed} value={d.open} onChange={(e) => setDay(wd, { open: e.target.value })} />
                    <input type="time" className="input py-2" disabled={d.closed} value={d.close} onChange={(e) => setDay(wd, { close: e.target.value })} />
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card space-y-4 p-5">
            <h2 className="font-semibold">Regras de agendamento & fidelidade</h2>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Intervalo da grade (min)" type="number" min={5} step={5} value={form.slot_interval_min} onChange={(e) => set('slot_interval_min', Number(e.target.value))} />
              <Input label="Antecedência mínima (min)" type="number" min={0} value={form.min_advance_min} onChange={(e) => set('min_advance_min', Number(e.target.value))} />
              <Input label="Cancelar até (min antes)" type="number" min={0} value={form.cancel_advance_min} onChange={(e) => set('cancel_advance_min', Number(e.target.value))} />
              <Input label="Janela de agendamento (dias)" type="number" min={1} value={form.max_advance_days} onChange={(e) => set('max_advance_days', Number(e.target.value))} />
              <Input label="Dias extras para VIP" type="number" min={0} value={form.vip_extra_days} onChange={(e) => set('vip_extra_days', Number(e.target.value))} />
              <Input label="Selos para recompensa" type="number" min={1} value={form.loyalty_goal} onChange={(e) => set('loyalty_goal', Number(e.target.value))} />
            </div>
            <Input label="Recompensa" value={form.loyalty_reward} onChange={(e) => set('loyalty_reward', e.target.value)} />
          </section>

          <SecretsSection />
        </div>
      </div>
    </>
  );
}

/** Chaves de API (Mercado Pago, Asaas, Stripe...) — tabela protegida, somente admin */
function SecretsSection() {
  const secrets = useQuery(async () => unwrap<{ key: string; value: string }[]>(await supabase.from('shop_secrets').select('key, value').order('key')), []);
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');

  async function save() {
    if (!key || !value) return;
    const { error } = await supabase.from('shop_secrets').upsert({ key: key.trim().toUpperCase(), value, updated_at: new Date().toISOString() });
    if (error) return toast.error(friendlyError(error));
    toast.success('Chave salva');
    setKey('');
    setValue('');
    secrets.refetch();
  }
  async function remove(k: string) {
    const { error } = await supabase.from('shop_secrets').delete().eq('key', k);
    if (error) return toast.error(friendlyError(error));
    secrets.refetch();
  }

  return (
    <section className="card space-y-4 p-5">
      <h2 className="flex items-center gap-2 font-semibold"><KeyRound className="h-4 w-4 text-gold" /> Chaves de API</h2>
      <p className="text-xs text-zinc-500">
        Visíveis apenas para administradores. Para uso em Edge Functions, prefira <code>supabase secrets set</code>; esta tabela serve para chaves consultadas pelo backend.
      </p>
      <ul className="divide-y divide-white/5">
        {secrets.data?.map((s) => (
          <li key={s.key} className="flex items-center gap-3 py-2 text-sm">
            <span className="font-mono text-xs">{s.key}</span>
            <span className="flex-1 truncate font-mono text-xs text-zinc-500">{'•'.repeat(8)}{s.value.slice(-4)}</span>
            <button onClick={() => remove(s.key)} className="text-zinc-500 hover:text-red-400" aria-label="Remover"><Trash2 className="h-4 w-4" /></button>
          </li>
        ))}
      </ul>
      <div className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
        <Input placeholder="MP_ACCESS_TOKEN" value={key} onChange={(e) => setKey(e.target.value)} />
        <Input placeholder="valor" type="password" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" />
        <Button variant="secondary" onClick={save} aria-label="Adicionar chave"><Plus className="h-4 w-4" /></Button>
      </div>
    </section>
  );
}
