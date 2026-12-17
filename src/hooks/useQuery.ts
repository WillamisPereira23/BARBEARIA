import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';
import { isSupabaseConfigured } from '@/lib/supabase';

/**
 * Hook mínimo de busca assíncrona com loading/erro/refetch.
 * Mantém os dados anteriores durante o refetch (sem "piscar" a tela).
 */
export function useQuery<T>(fetcher: () => Promise<T>, deps: DependencyList, options: { enabled?: boolean } = {}) {
  const enabled = (options.enabled ?? true) && isSupabaseConfigured;
  const [data, setData] = useState<T | undefined>(undefined);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<unknown>(null);
  const reqId = useRef(0);

  const run = useCallback(async () => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    const id = ++reqId.current;
    setLoading(true);
    try {
      const result = await fetcher();
      if (id === reqId.current) {
        setData(result);
        setError(null);
      }
    } catch (e) {
      if (id === reqId.current) setError(e);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);

  useEffect(() => {
    run();
  }, [run]);

  return { data, loading, error, refetch: run, setData };
}

/** Lança o erro do supabase-js ou devolve os dados tipados */
export function unwrap<T>(res: { data: unknown; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data as T;
}
