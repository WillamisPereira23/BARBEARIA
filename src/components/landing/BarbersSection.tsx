import { Link } from 'react-router-dom';
import { Star, Users } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import type { PublicBarber } from '@/types/database';

export function BarbersSection({ barbers, loading }: { barbers?: PublicBarber[]; loading: boolean }) {
  return (
    <section id="profissionais" className="scroll-mt-20 border-y border-white/5 bg-ink-900 py-20">
      <div className="container-app">
        <p className="eyebrow">Equipe</p>
        <h2 className="section-title mt-2">Nossos profissionais</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-80" />)
            : barbers?.map((b) => (
                <article key={b.id} className="card overflow-hidden">
                  <div className="relative aspect-[4/3] bg-ink-600">
                    {b.avatar_url ? (
                      <img src={b.avatar_url} alt={b.full_name} loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      <div className="grid h-full place-items-center">
                        <Avatar name={b.full_name} size={88} />
                      </div>
                    )}
                    {b.reviews_count > 0 && (
                      <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-ink/80 px-2.5 py-1 text-xs font-semibold backdrop-blur">
                        <Star className="h-3.5 w-3.5 fill-gold text-gold" /> {Number(b.rating).toFixed(1)}
                        <span className="font-normal text-zinc-400">({b.reviews_count})</span>
                      </span>
                    )}
                  </div>
                  <div className="p-5">
                    <h3 className="font-semibold">{b.full_name}</h3>
                    <p className="mt-0.5 text-sm text-zinc-400">{b.specialty ?? 'Barbeiro'}</p>
                    <Link to={`/agendar?barbeiro=${b.id}`}>
                      <Button variant="outline" size="sm" className="mt-4 w-full">
                        Agendar com {b.full_name.split(' ')[0]}
                      </Button>
                    </Link>
                  </div>
                </article>
              ))}
        </div>
        {!loading && !barbers?.length && <EmptyState icon={Users} title="Equipe em formação" description="Em breve você poderá escolher seu barbeiro favorito." />}
      </div>
    </section>
  );
}
