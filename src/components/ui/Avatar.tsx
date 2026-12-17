import { initials } from '@/lib/format';
import { cn } from '@/lib/cn';

export function Avatar({ src, name, size = 40, className }: { src?: string | null; name?: string | null; size?: number; className?: string }) {
  return src ? (
    <img src={src} alt={name ?? ''} width={size} height={size} loading="lazy" className={cn('shrink-0 rounded-full object-cover', className)} style={{ width: size, height: size }} />
  ) : (
    <div
      className={cn('grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-gold/30 to-gold-700/30 font-semibold text-gold', className)}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {initials(name)}
    </div>
  );
}
