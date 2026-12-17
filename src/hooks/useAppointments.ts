import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import type { Appointment, AppointmentStatus, BusySlot } from '@/types/database';
import { unwrap, useQuery } from './useQuery';

const APPOINTMENT_SELECT = '*, items:appointment_items(*), barber:profiles!appointments_barber_id_fkey(id, full_name, avatar_url), review:reviews(id, rating)';

interface Filters {
  clientId?: string;
  barberId?: string;
  from?: Date;
  to?: Date;
  statuses?: AppointmentStatus[];
  ascending?: boolean;
  /** escuta mudanças em tempo real (Supabase Realtime) */
  realtime?: boolean;
}

/** Lista agendamentos (o RLS já limita ao que o usuário pode ver) */
export function useAppointments(filters: Filters = {}, enabled = true) {
  const key = JSON.stringify({ ...filters, from: filters.from?.toISOString(), to: filters.to?.toISOString() });

  const query = useQuery(
    async () => {
      let q = supabase.from('appointments').select(APPOINTMENT_SELECT).order('starts_at', { ascending: filters.ascending ?? true });
      if (filters.clientId) q = q.eq('client_id', filters.clientId);
      if (filters.barberId) q = q.eq('barber_id', filters.barberId);
      if (filters.from) q = q.gte('starts_at', filters.from.toISOString());
      if (filters.to) q = q.lte('starts_at', filters.to.toISOString());
      if (filters.statuses?.length) q = q.in('status', filters.statuses);
      return unwrap<Appointment[]>(await q);
    },
    [key],
    { enabled },
  );

  const { refetch } = query;
  useEffect(() => {
    if (!filters.realtime || !enabled) return;
    const channel = supabase
      .channel(`appointments-${key}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, () => refetch())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [filters.realtime, enabled, key, refetch]);

  return query;
}

/** Ocupação sem dados pessoais, para o cálculo de disponibilidade */
export function useBusySlots(barberIds: string[], from: Date, to: Date, enabled = true) {
  return useQuery(
    async () =>
      unwrap<BusySlot[]>(
        await supabase.rpc('get_busy_slots', { p_barber_ids: barberIds, p_from: from.toISOString(), p_to: to.toISOString() }),
      ),
    [barberIds.join(','), from.getTime(), to.getTime()],
    { enabled: enabled && barberIds.length > 0 },
  );
}

export interface BookingInput {
  serviceIds: string[];
  startsAt: Date;
  barberId: string | null;
  notes?: string;
  useVip?: boolean;
  useLoyalty?: boolean;
  clientName?: string;
  clientPhone?: string;
  clientId?: string;
}

/** Ações de agendamento — todas passam por RPCs validadas no servidor */
export const appointmentActions = {
  async create(input: BookingInput): Promise<string> {
    const { data, error } = await supabase.rpc('create_booking', {
      p_service_ids: input.serviceIds,
      p_starts_at: input.startsAt.toISOString(),
      p_barber_id: input.barberId,
      p_notes: input.notes || null,
      p_use_vip: input.useVip ?? false,
      p_use_loyalty: input.useLoyalty ?? false,
      p_client_name: input.clientName || null,
      p_client_phone: input.clientPhone || null,
      p_client_id: input.clientId || null,
    });
    if (error) throw error;
    return data as string;
  },
  async cancel(id: string) {
    const { error } = await supabase.rpc('cancel_appointment', { p_appointment_id: id });
    if (error) throw error;
  },
  async setStatus(id: string, status: AppointmentStatus) {
    const { error } = await supabase.from('appointments').update({ status }).eq('id', id);
    if (error) throw error;
  },
  async reschedule(id: string, startsAt: Date, barberId?: string) {
    const { error } = await supabase.rpc('reschedule_appointment', {
      p_appointment_id: id,
      p_starts_at: startsAt.toISOString(),
      p_barber_id: barberId ?? null,
    });
    if (error) throw error;
  },
  async addItem(appointmentId: string, item: { productId?: string; serviceId?: string; quantity?: number }) {
    const { error } = await supabase.rpc('add_appointment_item', {
      p_appointment_id: appointmentId,
      p_product_id: item.productId ?? null,
      p_service_id: item.serviceId ?? null,
      p_quantity: item.quantity ?? 1,
    });
    if (error) throw error;
  },
  async removeItem(itemId: string) {
    const { error } = await supabase.rpc('remove_appointment_item', { p_item_id: itemId });
    if (error) throw error;
  },
  async setPaymentMethod(id: string, method: string) {
    const { error } = await supabase.from('appointments').update({ payment_method: method }).eq('id', id);
    if (error) throw error;
  },
  async review(appointment: Appointment, clientId: string, rating: number, comment?: string) {
    const { error } = await supabase.from('reviews').insert({
      appointment_id: appointment.id,
      client_id: clientId,
      barber_id: appointment.barber_id,
      rating,
      comment: comment || null,
    });
    if (error) throw error;
  },
};
