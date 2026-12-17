import { Link } from 'react-router-dom';
import { CalendarCheck, Clock, MapPin, Star } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Feedback';
import { getShopStatus } from '@/lib/shopStatus';
import { cn } from '@/lib/cn';
import type { ShopSettings } from '@/types/database';

export function Hero({ settings, loading, rating }: { settings?: ShopSettings; loading: boolean; rating?: number | null }) {
  const status = getShopStatus(settings);

  return (
    <section className="relative overflow-hidden">
      {settings?.hero_image_url ? (
        <img src={settings.hero_image_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(212,175,55,.18),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(212,175,55,.08),transparent_50%)]" />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-ink/40 via-ink/70 to-ink" />
      <div
        className="absolute inset-0 opacity-[0.04]"
        style={{ backgroundImage: 'repeating-linear-gradient(45deg,#fff 0 1px,transparent 1px 14px)' }}
        aria-hidden
      />

      <div className="container-app relative flex min-h-[calc(100svh-4rem)] flex-col justify-center py-16">
        <div className="max-w-2xl">
          {loading ? (
            <Skeleton className="h-8 w-56" />
          ) : (
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-ink-700/80 px-3.5 py-1.5 text-xs backdrop-blur">
              <span className={cn('relative flex h-2 w-2')}>
                {status.open && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />}
                <span className={cn('relative inline-flex h-2 w-2 rounded-full', status.open ? 'bg-emerald-400' : 'bg-red-400')} />
              </span>
              <span className="font-semibold">{status.open ? 'Aberto agora' : 'Fechado'}</span>
              <span className="text-zinc-400">· {status.label}</span>
            </div>
          )}

          <h1 className="mt-6 font-display text-5xl font-bold leading-[1.05] sm:text-6xl lg:text-7xl">
            O corte que <span className="gold-text">define</span> o seu estilo.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-zinc-300">
            {settings?.tagline ?? 'Estilo, precisão e atitude.'} Barbeiros experientes, ambiente premium e agendamento online em menos de 1 minuto.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link to="/agendar">
              <Button size="lg" className="w-full sm:w-auto">
                <CalendarCheck className="h-5 w-5" /> Agendar agora
              </Button>
            </Link>
            {settings?.maps_url && (
              <a href={settings.maps_url} target="_blank" rel="noreferrer">
                <Button size="lg" variant="secondary" className="w-full sm:w-auto">
                  <MapPin className="h-5 w-5" /> Como chegar
                </Button>
              </a>
            )}
          </div>

          <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-white/10 pt-8">
            {[
              { icon: Star, value: rating ? rating.toFixed(1) : 'Novo', label: 'Avaliação média' },
              { icon: Clock, value: '< 1 min', label: 'Para agendar' },
              { icon: MapPin, value: settings?.address?.split('-').pop()?.trim() ?? 'Centro', label: 'Localização' },
            ].map((s) => (
              <div key={s.label}>
                <dt className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <s.icon className="h-3.5 w-3.5 text-gold" /> {s.label}
                </dt>
                <dd className="mt-1 truncate text-lg font-semibold">{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
