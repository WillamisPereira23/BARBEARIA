import type { ShopSettings } from '@/types/database';
import { toMinutes } from './time';
import { WEEKDAYS } from './format';

/** "Aberto agora · Fecha às 20h" / "Fechado · Abre amanhã às 09:00" */
export function getShopStatus(settings: ShopSettings | undefined, now = new Date()) {
  if (!settings) return { open: false, label: '' };
  const hours = settings.opening_hours;
  const today = hours[String(now.getDay())];
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const fmt = (t: string) => (t.endsWith(':00') ? `${t.slice(0, 2).replace(/^0/, '')}h` : t);

  if (today && !today.closed) {
    const open = toMinutes(today.open)!;
    const close = toMinutes(today.close)!;
    if (nowMin >= open && nowMin < close) return { open: true, label: `Fecha às ${fmt(today.close)}` };
    if (nowMin < open) return { open: false, label: `Abre hoje às ${fmt(today.open)}` };
  }
  for (let i = 1; i <= 7; i++) {
    const wd = (now.getDay() + i) % 7;
    const d = hours[String(wd)];
    if (d && !d.closed) return { open: false, label: `Abre ${i === 1 ? 'amanhã' : WEEKDAYS[wd].toLowerCase()} às ${fmt(d.open)}` };
  }
  return { open: false, label: 'Temporariamente fechado' };
}
