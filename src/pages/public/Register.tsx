import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { useAuth } from '@/hooks/useAuth';
import { friendlyError } from '@/lib/supabase';
import { maskPhone } from '@/lib/format';
import { AuthCard, GoogleButton } from './AuthCard';

export default function Register() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ fullName: '', phone: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: k === 'phone' ? maskPhone(e.target.value) : e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (form.password.length < 8) return toast.error('A senha deve ter pelo menos 8 caracteres.');
    setLoading(true);
    try {
      const { needsConfirmation } = await signUp(form);
      if (needsConfirmation) {
        toast.success('Conta criada! Confirme seu e-mail para entrar.');
        navigate('/entrar', { state: location.state });
      } else {
        toast.success('Conta criada com sucesso!');
        navigate((location.state as { from?: string } | null)?.from ?? '/cliente');
      }
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard title="Criar conta" subtitle="Agende em segundos, acumule selos e participe do Clube VIP.">
      <GoogleButton />
      <div className="my-5 flex items-center gap-3 text-xs text-zinc-500">
        <span className="h-px flex-1 bg-white/10" /> ou <span className="h-px flex-1 bg-white/10" />
      </div>
      <form onSubmit={onSubmit} className="space-y-4">
        <Input label="Nome completo" name="fullName" required value={form.fullName} onChange={set('fullName')} autoComplete="name" />
        <Input label="WhatsApp" name="phone" inputMode="tel" placeholder="(11) 99999-9999" value={form.phone} onChange={set('phone')} autoComplete="tel" />
        <Input label="E-mail" type="email" name="email" required value={form.email} onChange={set('email')} autoComplete="email" />
        <Input label="Senha" type="password" name="password" required value={form.password} onChange={set('password')} hint="Mínimo de 8 caracteres" autoComplete="new-password" />
        <Button type="submit" className="w-full" size="lg" loading={loading}>
          Criar conta
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-zinc-400">
        Já tem conta?{' '}
        <Link to="/entrar" state={location.state} className="font-medium text-gold hover:underline">
          Entrar
        </Link>
      </p>
    </AuthCard>
  );
}
