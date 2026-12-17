import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { homeForRole, useAuth } from '@/hooks/useAuth';
import { friendlyError } from '@/lib/supabase';
import { AuthCard, GoogleButton } from './AuthCard';

export default function Login() {
  const { signIn, resetPassword, user, role, profileReady } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user && profileReady && role) navigate(from ?? homeForRole(role), { replace: true });
  }, [user, role, profileReady, from, navigate]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await signIn(email, password);
      toast.success('Bem-vindo de volta!');
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }

  async function onForgot() {
    if (!email) return toast.info('Digite seu e-mail para receber o link de redefinição.');
    try {
      await resetPassword(email);
      toast.success('Enviamos um link para seu e-mail.');
    } catch (err) {
      toast.error(friendlyError(err));
    }
  }

  return (
    <AuthCard title="Entrar" subtitle="Acesse sua conta para agendar e acompanhar seus horários.">
      <GoogleButton />
      <div className="my-5 flex items-center gap-3 text-xs text-zinc-500">
        <span className="h-px flex-1 bg-white/10" /> ou <span className="h-px flex-1 bg-white/10" />
      </div>
      <form onSubmit={onSubmit} className="space-y-4">
        <Input label="E-mail" type="email" name="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input label="Senha" type="password" name="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <div className="text-right">
          <button type="button" onClick={onForgot} className="text-xs text-zinc-400 hover:text-gold">
            Esqueci minha senha
          </button>
        </div>
        <Button type="submit" className="w-full" size="lg" loading={loading}>
          Entrar
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-zinc-400">
        Ainda não tem conta?{' '}
        <Link to="/cadastro" state={location.state} className="font-medium text-gold hover:underline">
          Cadastre-se
        </Link>
      </p>
    </AuthCard>
  );
}
