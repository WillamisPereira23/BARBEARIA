import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/layout/DashboardLayout';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Field';
import { useAuth } from '@/hooks/useAuth';
import { useStorage } from '@/hooks/useStorage';
import { friendlyError, supabase } from '@/lib/supabase';
import { maskPhone } from '@/lib/format';

export default function Profile() {
  const { profile, user, updateProfile, role } = useAuth();
  const [form, setForm] = useState({ full_name: '', phone: '', specialty: '', bio: '' });
  const [saving, setSaving] = useState(false);
  const { upload, uploading } = useStorage();
  const [password, setPassword] = useState('');
  const isStaff = role === 'barbeiro' || role === 'admin';

  useEffect(() => {
    if (profile) setForm({ full_name: profile.full_name, phone: profile.phone ?? '', specialty: profile.specialty ?? '', bio: profile.bio ?? '' });
  }, [profile]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        full_name: form.full_name,
        phone: form.phone || null,
        ...(isStaff ? { specialty: form.specialty || null, bio: form.bio || null } : {}),
      });
      toast.success('Perfil atualizado');
    } catch (err) {
      toast.error(friendlyError(err));
    } finally {
      setSaving(false);
    }
  }

  async function onAvatar(file?: File) {
    if (!file) return;
    try {
      const url = await upload(file, 'avatars');
      await updateProfile({ avatar_url: url });
      toast.success('Foto atualizada');
    } catch (err) {
      toast.error(friendlyError(err));
    }
  }

  async function changePassword() {
    if (password.length < 8) return toast.error('Mínimo de 8 caracteres.');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return toast.error(friendlyError(error));
    setPassword('');
    toast.success('Senha alterada');
  }

  return (
    <>
      <PageHeader title="Meu perfil" />
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <form onSubmit={save} className="card space-y-4 p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <Avatar src={profile?.avatar_url} name={profile?.full_name} size={72} />
            {/* upload no bucket "avatars" é restrito à equipe (barbeiro/admin) */}
            {isStaff && (
              <label className="cursor-pointer">
                <span className="inline-flex h-9 items-center rounded-xl border border-white/10 px-3 text-sm hover:border-gold/50">
                  {uploading ? 'Enviando...' : 'Alterar foto'}
                </span>
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploading} onChange={(e) => onAvatar(e.target.files?.[0])} />
              </label>
            )}
          </div>
          <Input label="Nome" value={form.full_name} required onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          <Input label="WhatsApp" value={form.phone} inputMode="tel" onChange={(e) => setForm({ ...form, phone: maskPhone(e.target.value) })} />
          <Input label="E-mail" value={user?.email ?? ''} disabled />
          {isStaff && (
            <>
              <Input label="Especialidade" placeholder="Ex.: Degradê e barba desenhada" value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} />
              <Textarea label="Bio" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} maxLength={400} />
            </>
          )}
          <Button type="submit" loading={saving}>Salvar alterações</Button>
        </form>

        <div className="card h-fit space-y-3 p-5">
          <h3 className="font-semibold">Alterar senha</h3>
          <Input type="password" placeholder="Nova senha" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          <Button variant="secondary" className="w-full" onClick={changePassword}>Atualizar senha</Button>
        </div>
      </div>
    </>
  );
}
