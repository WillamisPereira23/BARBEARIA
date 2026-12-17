import { supabase } from '@/lib/supabase';
import type { BarberSchedule, GalleryItem, Product, PublicBarber, Service, ShopSettings, VipPlan } from '@/types/database';
import { unwrap, useQuery } from './useQuery';

export function useShopSettings() {
  return useQuery(async () => unwrap<ShopSettings>(await supabase.from('shop_settings').select('*').eq('id', 1).single()), []);
}

export function useServices(includeInactive = false) {
  return useQuery(async () => {
    let q = supabase.from('services').select('*').order('sort_order').order('name');
    if (!includeInactive) q = q.eq('is_active', true);
    return unwrap<Service[]>(await q);
  }, [includeInactive]);
}

export function usePublicBarbers() {
  return useQuery(async () => unwrap<PublicBarber[]>(await supabase.from('public_barbers').select('*').order('full_name')), []);
}

export function useBarberSchedules(barberIds?: string[]) {
  const key = barberIds?.join(',') ?? 'all';
  return useQuery(async () => {
    let q = supabase.from('barber_schedules').select('*');
    if (barberIds?.length) q = q.in('barber_id', barberIds);
    return unwrap<BarberSchedule[]>(await q);
  }, [key]);
}

export function useVipPlans(includeInactive = false) {
  return useQuery(async () => {
    let q = supabase.from('vip_plans').select('*').order('sort_order');
    if (!includeInactive) q = q.eq('is_active', true);
    return unwrap<VipPlan[]>(await q);
  }, [includeInactive]);
}

export function useProducts(includeInactive = false) {
  return useQuery(async () => {
    let q = supabase.from('products').select('*').order('category').order('name');
    if (!includeInactive) q = q.eq('is_active', true);
    return unwrap<Product[]>(await q);
  }, [includeInactive]);
}

export function useGallery() {
  return useQuery(async () => unwrap<GalleryItem[]>(await supabase.from('gallery_items').select('*').order('sort_order').order('created_at', { ascending: false })), []);
}

/** Profissionais (perfil completo, visível para usuários logados via RLS) */
export function useStaff(includeInactive = false) {
  return useQuery(async () => {
    let q = supabase.from('profiles').select('*').in('role', ['barbeiro', 'admin']).order('full_name');
    if (!includeInactive) q = q.eq('is_active', true);
    return unwrap<import('@/types/database').Profile[]>(await q);
  }, [includeInactive]);
}
