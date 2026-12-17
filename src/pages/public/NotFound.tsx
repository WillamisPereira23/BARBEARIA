import { Link } from 'react-router-dom';
import { Scissors } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center px-6 text-center">
      <div>
        <Scissors className="mx-auto h-12 w-12 text-gold" />
        <h1 className="mt-6 font-display text-5xl font-bold">404</h1>
        <p className="mt-2 text-zinc-400">Essa página levou um corte que não deu certo.</p>
        <Link to="/">
          <Button className="mt-6">Voltar ao início</Button>
        </Link>
      </div>
    </div>
  );
}
