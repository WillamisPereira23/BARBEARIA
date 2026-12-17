import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BadgePercent, Ban, CalendarClock, CalendarDays, Crown, Gift, Images, LayoutDashboard, LogOut, Menu, Package,
  Scissors, Settings, Users, Wallet, X, User, CalendarPlus, type LucideIcon,
} from 'lucide-react';
import { Logo } from './Logo';
import { Avatar } from '@/components/ui/Avatar';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/cn';
import type { UserRole } from '@/types/database';

interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean }
interface NavGroup { title: string; items: NavItem[]; roles: UserRole[] }

const groups: NavGroup[] = [
  {
    title: 'Cliente',
    roles: ['cliente'],
    items: [
      { to: '/cliente', label: 'Meus agendamentos', icon: CalendarDays, end: true },
      { to: '/agendar', label: 'Novo agendamento', icon: CalendarPlus },
      { to: '/cliente/vip', label: 'Clube VIP', icon: Crown },
      { to: '/cliente/fidelidade', label: 'Fidelidade', icon: Gift },
      { to: '/cliente/perfil', label: 'Perfil', icon: User },
    ],
  },
  {
    title: 'Profissional',
    roles: ['barbeiro', 'admin'],
    items: [
      { to: '/barbeiro', label: 'Minha agenda', icon: CalendarClock, end: true },
      { to: '/barbeiro/bloqueios', label: 'Bloqueios', icon: Ban },
      { to: '/barbeiro/comissoes', label: 'Comissões', icon: BadgePercent },
      { to: '/barbeiro/perfil', label: 'Perfil', icon: User },
    ],
  },
  {
    title: 'Administração',
    roles: ['admin'],
    items: [
      { to: '/admin', label: 'Visão geral', icon: LayoutDashboard, end: true },
      { to: '/admin/agenda', label: 'Agenda global', icon: CalendarDays },
      { to: '/admin/equipe', label: 'Equipe', icon: Users },
      { to: '/admin/servicos', label: 'Serviços', icon: Scissors },
      { to: '/admin/vip', label: 'Clube VIP', icon: Crown },
      { to: '/admin/produtos', label: 'Produtos & PDV', icon: Package },
      { to: '/admin/caixa', label: 'Fluxo de caixa', icon: Wallet },
      { to: '/admin/galeria', label: 'Galeria', icon: Images },
      { to: '/admin/configuracoes', label: 'Configurações', icon: Settings },
    ],
  },
];

export function DashboardLayout() {
  const { profile, role, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const visible = groups.filter((g) => role && g.roles.includes(role));

  const Sidebar = (
    <aside className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Logo />
      </div>
      <nav className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {visible.map((g) => (
          <div key={g.title}>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-widest text-zinc-500">{g.title}</p>
            <ul className="space-y-0.5">
              {g.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition',
                        isActive ? 'bg-gold/10 font-medium text-gold' : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-100',
                      )
                    }
                  >
                    <item.icon className="h-[18px] w-[18px]" />
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-white/5 p-3">
        <div className="flex items-center gap-3 rounded-xl p-2">
          <Avatar src={profile?.avatar_url} name={profile?.full_name} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{profile?.full_name}</p>
            <p className="text-xs capitalize text-zinc-500">{role}</p>
          </div>
          <button
            onClick={async () => {
              await signOut();
              navigate('/');
            }}
            className="rounded-lg p-2 text-zinc-400 hover:bg-white/5 hover:text-red-400"
            aria-label="Sair"
            title="Sair"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <div className="fixed inset-y-0 left-0 hidden w-64 border-r border-white/5 bg-ink-900 lg:block">{Sidebar}</div>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/70" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 border-r border-white/5 bg-ink-900">
            <button className="absolute right-3 top-4 rounded-lg p-2" onClick={() => setOpen(false)} aria-label="Fechar menu">
              <X className="h-5 w-5" />
            </button>
            {Sidebar}
          </div>
        </div>
      )}

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/5 bg-ink/80 px-4 backdrop-blur-xl lg:hidden">
        <button onClick={() => setOpen(true)} className="rounded-lg p-2" aria-label="Abrir menu">
          <Menu className="h-5 w-5" />
        </button>
        <Link to="/" className="font-display font-bold">Barbearia</Link>
        <Avatar src={profile?.avatar_url} name={profile?.full_name} size={32} />
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        <Outlet />
      </main>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-2xl font-bold sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-zinc-400">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
