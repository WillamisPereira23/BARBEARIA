import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { FullPageLoader } from '@/components/ui/Feedback';
import { homeForRole, useAuth } from '@/hooks/useAuth';
import type { UserRole } from '@/types/database';

/** Protege rotas por sessão e por papel. Sem papel permitido => redireciona para a home do usuário. */
export function ProtectedRoute({ roles }: { roles?: UserRole[] }) {
  const { user, role, loading, profile, profileReady, signOut } = useAuth();
  const location = useLocation();

  if (loading || !profileReady) return <FullPageLoader />;
  if (!user) return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  if (!profile)
    return (
      <div className="grid min-h-screen place-items-center p-6 text-center">
        <div>
          <p className="text-zinc-300">Não encontramos seu perfil. Verifique se o script SQL foi executado no Supabase.</p>
          <button onClick={signOut} className="mt-4 text-sm text-gold underline">Sair</button>
        </div>
      </div>
    );
  if (roles && role && !roles.includes(role)) return <Navigate to={homeForRole(role)} replace />;
  return <Outlet />;
}
