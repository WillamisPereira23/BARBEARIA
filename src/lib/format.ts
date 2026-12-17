import { format, formatDistanceToNowStrict } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { AppointmentStatus, ServiceCategory } from '@/types/database';

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const money = (v: number | null | undefined) => brl.format(Number(v ?? 0));

export const duration = (min: number) => {
  if (min < 60) return `${min}min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
};

export const fmtDate = (d: string | Date, pattern = "dd 'de' MMM") => format(new Date(d), pattern, { locale: ptBR });
export const fmtTime = (d: string | Date) => format(new Date(d), 'HH:mm');
export const fmtDateTime = (d: string | Date) => format(new Date(d), "EEE, dd/MM 'às' HH:mm", { locale: ptBR });
export const fromNow = (d: string | Date) => formatDistanceToNowStrict(new Date(d), { locale: ptBR, addSuffix: true });

export const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export const CATEGORY_LABEL: Record<ServiceCategory, string> = {
  cabelo: 'Cabelo',
  barba: 'Barba',
  combo: 'Combos',
  tratamento: 'Tratamentos',
};

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  agendado: 'Agendado',
  em_atendimento: 'Em atendimento',
  concluido: 'Concluído',
  no_show: 'Não compareceu',
  cancelado: 'Cancelado',
};

export const initials = (name?: string | null) =>
  (name ?? '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

export const onlyDigits = (s: string) => s.replace(/\D/g, '');

export const maskPhone = (s: string) => {
  const d = onlyDigits(s).slice(0, 11);
  if (d.length <= 10) return d.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3').replace(/-$/, '');
  return d.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3');
};
