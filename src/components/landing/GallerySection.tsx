import { useState } from 'react';
import { Images, X } from 'lucide-react';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { cn } from '@/lib/cn';
import type { GalleryItem } from '@/types/database';

export function GallerySection({ items, loading }: { items?: GalleryItem[]; loading: boolean }) {
  const [zoom, setZoom] = useState<GalleryItem | null>(null);

  return (
    <section id="galeria" className="container-app scroll-mt-20 py-20">
      <p className="eyebrow">Lookbook</p>
      <h2 className="section-title mt-2">Galeria de cortes</h2>
      <div className="mt-10 grid auto-rows-[160px] grid-cols-2 gap-3 sm:auto-rows-[220px] md:grid-cols-4">
        {loading
          ? Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className={cn(i % 5 === 0 && 'row-span-2')} />)
          : items?.slice(0, 12).map((g, i) => (
              <button
                key={g.id}
                onClick={() => setZoom(g)}
                className={cn('group relative overflow-hidden rounded-2xl bg-ink-600', i % 5 === 0 && 'row-span-2')}
              >
                <img src={g.image_url} alt={g.title ?? 'Corte'} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                {g.title && (
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3 text-left text-sm opacity-0 transition group-hover:opacity-100">
                    {g.title}
                  </span>
                )}
              </button>
            ))}
      </div>
      {!loading && !items?.length && <EmptyState icon={Images} title="Galeria em breve" description="Fotos dos nossos trabalhos serão publicadas aqui." />}

      {zoom && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-4" onClick={() => setZoom(null)}>
          <button className="absolute right-4 top-4 rounded-full bg-white/10 p-2" aria-label="Fechar">
            <X />
          </button>
          <img src={zoom.image_url} alt={zoom.title ?? ''} className="max-h-[85vh] max-w-full rounded-2xl object-contain" />
        </div>
      )}
    </section>
  );
}
