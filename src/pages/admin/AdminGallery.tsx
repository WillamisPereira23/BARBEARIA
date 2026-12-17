import { useState } from 'react';
import { toast } from 'sonner';
import { Images, Link2, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { Input, Select } from '@/components/ui/Field';
import { ImageUpload } from '@/components/ui/ImageUpload';
import { useGallery, useStaff } from '@/hooks/useShopData';
import { useStorage } from '@/hooks/useStorage';
import { friendlyError, supabase } from '@/lib/supabase';

export default function AdminGallery() {
  const { data, loading, refetch } = useGallery();
  const storage = useStorage();
  const staff = useStaff();
  const [title, setTitle] = useState('');
  const [barberId, setBarberId] = useState('');
  const [url, setUrl] = useState('');

  async function add(imageUrl: string) {
    const { error } = await supabase.from('gallery_items').insert({ image_url: imageUrl, title: title || null, barber_id: barberId || null });
    if (error) return toast.error(friendlyError(error));
    toast.success('Foto publicada na galeria');
    setTitle('');
    setUrl('');
    refetch();
  }

  async function remove(id: string, imageUrl: string) {
    const { error } = await supabase.from('gallery_items').delete().eq('id', id);
    if (error) return toast.error(friendlyError(error));
    // apaga também o arquivo do bucket (URLs externas são ignoradas)
    await storage.remove(imageUrl).catch(() => toast.warning('Foto removida da galeria, mas o arquivo não pôde ser apagado do Storage.'));
    toast.success('Foto removida');
    refetch();
  }

  return (
    <>
      <PageHeader title="Galeria (Lookbook)" description="Fotos armazenadas no bucket gallery do Supabase Storage." />
      <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
        <div className="card h-fit space-y-4 p-5">
          <Input label="Título (opcional)" placeholder="Ex.: Low fade + barba" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Select label="Profissional" value={barberId} onChange={(e) => setBarberId(e.target.value)}>
            <option value="">—</option>
            {staff.data?.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </Select>
          <ImageUpload bucket="gallery" onChange={add} label="Enviar foto" />
          <div className="border-t border-white/5 pt-4">
            <p className="label">Ou adicionar por URL</p>
            <div className="flex gap-2">
              <Input placeholder="https://..." value={url} onChange={(e) => setUrl(e.target.value)} className="flex-1" />
              <Button variant="secondary" size="icon" className="h-[42px] w-[42px]" disabled={!/^https?:\/\//.test(url)} onClick={() => add(url)} aria-label="Adicionar URL">
                <Link2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {loading && !data ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="aspect-square" />)}</div>
        ) : !data?.length ? (
          <EmptyState icon={Images} title="Galeria vazia" description="Envie fotos dos melhores cortes para a vitrine do site." />
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {data.map((g) => (
              <div key={g.id} className="group relative aspect-square overflow-hidden rounded-2xl bg-ink-600">
                <img src={g.image_url} alt={g.title ?? ''} loading="lazy" className="h-full w-full object-cover" />
                <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-t from-black/80 via-transparent p-2 opacity-0 transition group-hover:opacity-100">
                  <button onClick={() => remove(g.id, g.image_url)} className="ml-auto rounded-lg bg-black/60 p-2 text-red-400" aria-label="Remover"><Trash2 className="h-4 w-4" /></button>
                  {g.title && <p className="text-sm">{g.title}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
