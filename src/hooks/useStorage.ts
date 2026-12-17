import { useCallback, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from './useAuth';

export type StorageBucket = 'avatars' | 'gallery' | 'catalog';

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_SIDE = 1920;
const ACCEPTED = /^image\/(jpeg|png|webp)$/;

/** Redimensiona para no máx. 1920px e converte para WebP (menos banda, carregamento mais rápido). */
async function optimize(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.85));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file; // navegador sem suporte: envia o original
  }
}

/** Extrai bucket e caminho de uma URL pública do Supabase Storage */
export function parseStorageUrl(url: string): { bucket: StorageBucket; path: string } | null {
  const m = url.match(/\/storage\/v1\/object\/public\/(avatars|gallery|catalog)\/(.+)$/);
  return m ? { bucket: m[1] as StorageBucket, path: decodeURIComponent(m[2]) } : null;
}

/**
 * Upload e remoção de imagens no Supabase Storage.
 * Os arquivos ficam em {bucket}/{uid}/{ano}/{aleatório}.webp e a URL pública é salva na tabela do Postgres.
 * Políticas: leitura pública; escrita apenas para barbeiro/admin (ver schema.sql).
 */
export function useStorage() {
  const { user } = useAuth();
  const [uploading, setUploading] = useState(false);

  const upload = useCallback(
    async (file: File, bucket: StorageBucket): Promise<string> => {
      if (!user) throw new Error('Sessão expirada. Entre novamente.');
      if (!ACCEPTED.test(file.type)) throw new Error('Use imagens JPG, PNG ou WEBP.');

      setUploading(true);
      try {
        const body = await optimize(file);
        if (body.size > MAX_BYTES) throw new Error('Imagem maior que 5 MB.');
        const ext = body.type === 'image/webp' ? 'webp' : file.name.split('.').pop()?.toLowerCase() || 'jpg';
        const path = `${user.id}/${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;

        const { error } = await supabase.storage.from(bucket).upload(path, body, {
          contentType: body.type || file.type,
          cacheControl: '31536000',
          upsert: false,
        });
        if (error) throw error;
        return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
      } finally {
        setUploading(false);
      }
    },
    [user],
  );

  /** Remove o arquivo a partir da URL pública (ignora URLs externas) */
  const remove = useCallback(async (publicUrl: string | null | undefined) => {
    const parsed = publicUrl ? parseStorageUrl(publicUrl) : null;
    if (!parsed) return;
    const { error } = await supabase.storage.from(parsed.bucket).remove([parsed.path]);
    if (error) throw error;
  }, []);

  return { upload, remove, uploading };
}
