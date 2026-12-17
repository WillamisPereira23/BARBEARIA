import { AlertTriangle } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';

export function SetupNotice() {
  if (isSupabaseConfigured) return null;
  return (
    <div className="flex items-center justify-center gap-2 bg-amber-500/10 px-4 py-2 text-center text-xs text-amber-300">
      <AlertTriangle className="h-4 w-4 shrink-0" />
      Supabase não configurado: preencha <code className="font-mono">VITE_SUPABASE_URL</code> e <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> no arquivo <code className="font-mono">.env</code>.
    </div>
  );
}
