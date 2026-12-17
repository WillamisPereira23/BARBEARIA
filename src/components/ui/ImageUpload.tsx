import { useRef } from 'react';
import { ImagePlus, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useStorage, type StorageBucket } from '@/hooks/useStorage';
import { friendlyError } from '@/lib/supabase';
import { cn } from '@/lib/cn';

export function ImageUpload({ value, onChange, bucket, className, label = 'Enviar imagem' }: { value?: string | null; onChange: (url: string) => void; bucket: StorageBucket; className?: string; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const { upload, uploading } = useStorage();

  async function handle(file?: File) {
    if (!file) return;
    try {
      const url = await upload(file, bucket);
      onChange(url);
      toast.success('Imagem enviada');
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      if (ref.current) ref.current.value = '';
    }
  }

  return (
    <button
      type="button"
      disabled={uploading}
      onClick={() => ref.current?.click()}
      className={cn('group relative grid aspect-video w-full place-items-center overflow-hidden rounded-xl border border-dashed border-white/15 bg-ink-800 text-zinc-400 hover:border-gold/50', className)}
    >
      {value && <img src={value} alt="" className="absolute inset-0 h-full w-full object-cover opacity-80 group-hover:opacity-50" />}
      <span className="relative flex items-center gap-2 rounded-lg bg-black/50 px-3 py-1.5 text-sm">
        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
        {uploading ? 'Enviando...' : label}
      </span>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => handle(e.target.files?.[0])} />
    </button>
  );
}
