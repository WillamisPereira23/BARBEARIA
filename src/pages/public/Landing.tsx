import { Link } from 'react-router-dom';
import { CalendarCheck } from 'lucide-react';
import { Hero } from '@/components/landing/Hero';
import { ServicesSection } from '@/components/landing/ServicesSection';
import { BarbersSection } from '@/components/landing/BarbersSection';
import { GallerySection } from '@/components/landing/GallerySection';
import { VipSection } from '@/components/landing/VipSection';
import { Button } from '@/components/ui/Button';
import { useGallery, usePublicBarbers, useServices, useShopSettings, useVipPlans } from '@/hooks/useShopData';

export default function Landing() {
  const settings = useShopSettings();
  const services = useServices();
  const barbers = usePublicBarbers();
  const gallery = useGallery();
  const plans = useVipPlans();

  // média ponderada pelas avaliações reais de todos os profissionais
  const totalReviews = barbers.data?.reduce((n, b) => n + b.reviews_count, 0) ?? 0;
  const avgRating = totalReviews ? barbers.data!.reduce((n, b) => n + Number(b.rating) * b.reviews_count, 0) / totalReviews : null;

  return (
    <>
      <Hero settings={settings.data} loading={settings.loading} rating={avgRating} />
      <ServicesSection services={services.data} loading={services.loading} />
      <BarbersSection barbers={barbers.data} loading={barbers.loading} />
      <GallerySection items={gallery.data} loading={gallery.loading} />
      <VipSection plans={plans.data} loading={plans.loading} />

      <section className="container-app py-20">
        <div className="card flex flex-col items-center gap-6 bg-gradient-to-br from-ink-600 to-ink-700 p-10 text-center sm:p-14">
          <h2 className="section-title max-w-xl">Pronto para o próximo corte?</h2>
          <p className="max-w-md text-zinc-400">Escolha o serviço, o profissional e o horário. Confirmação na hora.</p>
          <Link to="/agendar">
            <Button size="lg">
              <CalendarCheck className="h-5 w-5" /> Agendar agora
            </Button>
          </Link>
        </div>
      </section>
    </>
  );
}
