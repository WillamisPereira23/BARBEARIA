import type { BarberSchedule, BusySlot, ShopSettings } from '@/types/database';
import { atMinutes, toMinutes } from './time';

export interface SlotOption {
  /** minutos desde 00:00 */
  minutes: number;
  start: Date;
  /** barbeiros livres para o intervalo completo [start, start + duração) */
  barberIds: string[];
}

interface ComputeArgs {
  day: Date;
  durationMin: number;
  barberIds: string[];
  schedules: BarberSchedule[];
  busy: BusySlot[];
  settings: ShopSettings;
  now?: Date;
}

/**
 * Calcula horários realmente livres:
 *  - interseção entre funcionamento da loja e jornada do barbeiro
 *  - exclui almoço, bloqueios e agendamentos existentes (considerando a duração total)
 *  - respeita antecedência mínima
 * O servidor (create_booking) revalida tudo para evitar corrida entre clientes.
 */
export function computeAvailableSlots({ day, durationMin, barberIds, schedules, busy, settings, now = new Date() }: ComputeArgs): SlotOption[] {
  const weekday = day.getDay();
  const shopDay = settings.opening_hours?.[String(weekday)];
  if (!shopDay || shopDay.closed || durationMin <= 0) return [];

  const shopOpen = toMinutes(shopDay.open)!;
  const shopClose = toMinutes(shopDay.close)!;
  const step = settings.slot_interval_min || 15;
  const earliest = now.getTime() + settings.min_advance_min * 60_000;

  const result = new Map<number, string[]>();

  for (const barberId of barberIds) {
    const sched = schedules.find((s) => s.barber_id === barberId && s.weekday === weekday);
    if (!sched || sched.is_day_off) continue;

    const start = Math.max(shopOpen, toMinutes(sched.start_time)!);
    const end = Math.min(shopClose, toMinutes(sched.end_time)!);
    const lunchStart = toMinutes(sched.lunch_start);
    const lunchEnd = toMinutes(sched.lunch_end);

    const barberBusy = busy
      .filter((b) => b.barber_id === barberId)
      .map((b) => [new Date(b.starts_at).getTime(), new Date(b.ends_at).getTime()] as const);

    // alinha o primeiro slot à grade do intervalo
    for (let m = Math.ceil(start / step) * step; m + durationMin <= end; m += step) {
      const mEnd = m + durationMin;
      if (lunchStart !== null && lunchEnd !== null && m < lunchEnd && mEnd > lunchStart) continue;

      const s = atMinutes(day, m).getTime();
      const e = s + durationMin * 60_000;
      if (s < earliest) continue;
      if (barberBusy.some(([bs, be]) => s < be && e > bs)) continue;

      const list = result.get(m) ?? [];
      list.push(barberId);
      result.set(m, list);
    }
  }

  return [...result.entries()]
    .sort(([a], [b]) => a - b)
    .map(([minutes, ids]) => ({ minutes, start: atMinutes(day, minutes), barberIds: ids }));
}

/** Escolhe o barbeiro "primeiro disponível": o com menos compromissos no dia */
export function pickLeastBusy(barberIds: string[], busy: BusySlot[]) {
  return [...barberIds].sort(
    (a, b) => busy.filter((x) => x.barber_id === a).length - busy.filter((x) => x.barber_id === b).length,
  )[0];
}
