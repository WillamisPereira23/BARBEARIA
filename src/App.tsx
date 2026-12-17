import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { SetupNotice } from '@/components/layout/SetupNotice';
import { FullPageLoader } from '@/components/ui/Feedback';
import Landing from '@/pages/public/Landing';

// Code-splitting por área: o cliente não baixa o código do admin
const Login = lazy(() => import('@/pages/public/Login'));
const Register = lazy(() => import('@/pages/public/Register'));
const NotFound = lazy(() => import('@/pages/public/NotFound'));
const Booking = lazy(() => import('@/pages/public/Booking'));

const ClientAppointments = lazy(() => import('@/pages/client/ClientAppointments'));
const ClientVip = lazy(() => import('@/pages/client/ClientVip'));
const ClientLoyalty = lazy(() => import('@/pages/client/ClientLoyalty'));
const Profile = lazy(() => import('@/pages/client/Profile'));

const BarberAgenda = lazy(() => import('@/pages/barber/BarberAgenda'));
const BarberBlocks = lazy(() => import('@/pages/barber/BarberBlocks'));
const BarberCommissions = lazy(() => import('@/pages/barber/BarberCommissions'));

const AdminOverview = lazy(() => import('@/pages/admin/AdminOverview'));
const AdminAgenda = lazy(() => import('@/pages/admin/AdminAgenda'));
const AdminTeam = lazy(() => import('@/pages/admin/AdminTeam'));
const AdminServices = lazy(() => import('@/pages/admin/AdminServices'));
const AdminVip = lazy(() => import('@/pages/admin/AdminVip'));
const AdminProducts = lazy(() => import('@/pages/admin/AdminProducts'));
const AdminCashflow = lazy(() => import('@/pages/admin/AdminCashflow'));
const AdminGallery = lazy(() => import('@/pages/admin/AdminGallery'));
const AdminSettings = lazy(() => import('@/pages/admin/AdminSettings'));

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <>
      <SetupNotice />
      <ScrollToTop />
      <Suspense fallback={<FullPageLoader />}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route index element={<Landing />} />
            <Route path="agendar" element={<Booking />} />
            <Route path="entrar" element={<Login />} />
            <Route path="cadastro" element={<Register />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route element={<ProtectedRoute roles={['cliente']} />}>
                <Route path="cliente" element={<ClientAppointments />} />
                <Route path="cliente/vip" element={<ClientVip />} />
                <Route path="cliente/fidelidade" element={<ClientLoyalty />} />
                <Route path="cliente/perfil" element={<Profile />} />
              </Route>

              <Route element={<ProtectedRoute roles={['barbeiro', 'admin']} />}>
                <Route path="barbeiro" element={<BarberAgenda />} />
                <Route path="barbeiro/bloqueios" element={<BarberBlocks />} />
                <Route path="barbeiro/comissoes" element={<BarberCommissions />} />
                <Route path="barbeiro/perfil" element={<Profile />} />
              </Route>

              <Route element={<ProtectedRoute roles={['admin']} />}>
                <Route path="admin" element={<AdminOverview />} />
                <Route path="admin/agenda" element={<AdminAgenda />} />
                <Route path="admin/equipe" element={<AdminTeam />} />
                <Route path="admin/servicos" element={<AdminServices />} />
                <Route path="admin/vip" element={<AdminVip />} />
                <Route path="admin/produtos" element={<AdminProducts />} />
                <Route path="admin/caixa" element={<AdminCashflow />} />
                <Route path="admin/galeria" element={<AdminGallery />} />
                <Route path="admin/configuracoes" element={<AdminSettings />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  );
}
