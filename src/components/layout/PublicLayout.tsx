import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Instagram, MapPin, Menu, MessageCircle, Phone, X } from 'lucide-react';
import { Logo } from './Logo';
import { Button } from '@/components/ui/Button';
import { homeForRole, useAuth } from '@/hooks/useAuth';
import { useShopSettings } from '@/hooks/useShopData';
import { whatsappLink } from '@/lib/whatsapp';
import { cn } from '@/lib/cn';
import { WEEKDAYS } from '@/lib/format';

const links = [
  { href: '/#servicos', label: 'Serviços' },
  { href: '/#profissionais', label: 'Profissionais' },
  { href: '/#galeria', label: 'Galeria' },
  { href: '/#vip', label: 'Clube VIP' },
];

export function PublicLayout() {
  const { user, role } = useAuth();
  const { data: settings } = useShopSettings();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-white/5 bg-ink/80 backdrop-blur-xl">
        <div className="container-app flex h-16 items-center justify-between">
          <Logo name={settings?.name} />
          <nav className="hidden items-center gap-7 md:flex">
            {links.map((l) => (
              <a key={l.href} href={l.href} className="text-sm text-zinc-300 transition hover:text-gold">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <Link to={homeForRole(role)}>
                <Button variant="ghost" size="sm">Minha área</Button>
              </Link>
            ) : (
              <NavLink to="/entrar">
                <Button variant="ghost" size="sm">Entrar</Button>
              </NavLink>
            )}
            <Link to="/agendar">
              <Button size="sm">Agendar agora</Button>
            </Link>
          </div>
          <button className="rounded-lg p-2 md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
            {open ? <X /> : <Menu />}
          </button>
        </div>
        <div className={cn('overflow-hidden border-t border-white/5 transition-all md:hidden', open ? 'max-h-96' : 'max-h-0 border-transparent')}>
          <div className="container-app flex flex-col gap-1 py-3">
            {links.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 text-zinc-300 hover:bg-white/5">
                {l.label}
              </a>
            ))}
            <Link to={user ? homeForRole(role) : '/entrar'} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 text-zinc-300 hover:bg-white/5">
              {user ? 'Minha área' : 'Entrar / Cadastrar'}
            </Link>
            <Link to="/agendar" onClick={() => setOpen(false)}>
              <Button className="mt-2 w-full">Agendar agora</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-white/5 bg-ink-900">
        <div className="container-app grid gap-10 py-12 md:grid-cols-3">
          <div>
            <Logo name={settings?.name} />
            <p className="mt-4 max-w-xs text-sm text-zinc-400">{settings?.tagline}</p>
          </div>
          <div className="space-y-3 text-sm text-zinc-400">
            <h4 className="font-semibold text-zinc-100">Contato</h4>
            {settings?.address && (
              <a href={settings.maps_url ?? '#'} target="_blank" rel="noreferrer" className="flex gap-2 hover:text-gold">
                <MapPin className="h-4 w-4 shrink-0" /> {settings.address}
              </a>
            )}
            {settings?.phone && (
              <p className="flex gap-2">
                <Phone className="h-4 w-4" /> {settings.phone}
              </p>
            )}
            {settings?.whatsapp && (
              <a href={whatsappLink(settings.whatsapp, 'Olá! Gostaria de mais informações.')} target="_blank" rel="noreferrer" className="flex gap-2 hover:text-gold">
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            )}
            {settings?.instagram && (
              <a href={`https://instagram.com/${settings.instagram.replace('@', '')}`} target="_blank" rel="noreferrer" className="flex gap-2 hover:text-gold">
                <Instagram className="h-4 w-4" /> {settings.instagram}
              </a>
            )}
          </div>
          <div className="text-sm text-zinc-400">
            <h4 className="mb-3 font-semibold text-zinc-100">Horários</h4>
            <ul className="space-y-1.5">
              {settings &&
                [1, 2, 3, 4, 5, 6, 0].map((d) => {
                  const h = settings.opening_hours[String(d)];
                  return (
                    <li key={d} className="flex justify-between gap-4">
                      <span>{WEEKDAYS[d]}</span>
                      <span className="tabular-nums">{!h || h.closed ? 'Fechado' : `${h.open} – ${h.close}`}</span>
                    </li>
                  );
                })}
            </ul>
          </div>
        </div>
        <p className="border-t border-white/5 py-5 text-center text-xs text-zinc-500">
          © {new Date().getFullYear()} {settings?.name ?? 'Barbearia Premium'}. Todos os direitos reservados.
        </p>
      </footer>
    </div>
  );
}
