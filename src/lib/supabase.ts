import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey && !url.includes('SEU-PROJETO'));

export const supabase = createClient(url || 'https://placeholder.supabase.co', anonKey || 'placeholder', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

/** Converte erros do Supabase/Postgres em mensagens amigáveis */
export function friendlyError(error: unknown): string {
  const e = error as { message?: string; code?: string } | null;
  if (!e) return 'Erro inesperado.';
  if (e.code === '23P01') return 'Conflito de horário: este profissional já possui atendimento neste período.';
  if (e.code === '23505') return 'Registro duplicado.';
  if (e.code === '42501') return 'Você não tem permissão para esta ação.';
  if (e.message?.includes('Invalid login credentials')) return 'E-mail ou senha incorretos.';
  if (e.message?.includes('Email not confirmed')) return 'Confirme seu e-mail antes de entrar.';
  if (e.message?.includes('User already registered')) return 'Este e-mail já está cadastrado.';
  if (e.message?.includes('row-level security')) return 'Você não tem permissão para esta ação.';
  if (e.message?.includes('maximum allowed size')) return 'Arquivo maior que o limite permitido (5 MB).';
  if (e.message?.includes('Bucket not found')) return 'Bucket do Storage não encontrado. Execute o schema.sql.';
  if (e.message?.includes('Failed to fetch')) return 'Sem conexão com o servidor.';
  return e.message ?? 'Erro inesperado.';
}
