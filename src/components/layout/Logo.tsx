import { Scissors } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Logo({ name = 'Barbearia Premium' }: { name?: string }) {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gold text-ink">
        <Scissors className="h-5 w-5" />
      </span>
      <span className="font-display text-lg font-bold leading-none">{name}</span>
    </Link>
  );
}
