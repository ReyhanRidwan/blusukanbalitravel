import { useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import HeroSection from './components/HeroSection';
import DestinationGrid from './components/DestinationGrid';
import ActivitySection from './components/ActivitySection';
import ExperienceDetails from './components/ExperienceDetails';
import GallerySection from './components/GallerySection';
import ReviewsSection from './components/ReviewsSection';
import Footer from './components/Footer';
import BookingModal from './components/BookingModal';

// Brand New Multi-page components
import TourCatalog from './components/TourCatalog';
import AboutSection from './components/AboutSection';
import WhyUsSection from './components/WhyUsSection';
import ContactSection from './components/ContactSection';
import RentalSection from './components/RentalSection';
import RentalPage from './components/RentalPage';
import ArticlesSection from './components/ArticlesSection';
import TourDetailPage from './components/TourDetailPage';
import AdminApp from './components/admin/AdminApp';

import { BookingDetails } from './types';
import { CatalogProvider, useCatalog } from './context/CatalogContext';

type Page = 'home' | 'tours' | 'rental' | 'articles' | 'about' | 'gallery' | 'whyus' | 'contact';

function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

function getTourIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/tours\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

function AppRouter() {
  const { tours } = useCatalog();
  const [routePath, setRoutePath] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [activePage, setActivePage] = useState<Page>('home');
  const [heroActiveIndex, setHeroActiveIndex] = useState<number>(0);
  const [isBookingOpen, setIsBookingOpen] = useState<boolean>(false);
  const [preSelectedExperienceId, setPreSelectedExperienceId] = useState<string>('jeep-adventure');
  const [preSelectedVehicleId, setPreSelectedVehicleId] = useState<string>('toyota-avanza');

  useEffect(() => {
    const handlePopState = () => {
      setRoutePath(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateToPath = (nextPath: string) => {
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoutePath(nextPath);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  if (isAdminPath(routePath)) {
    return <AdminApp onBackToSite={() => navigateToPath('/')} />;
  }

  const activeTourId = getTourIdFromPath(routePath);
  const activeTourDetail = activeTourId
    ? tours.find((t) => t.id === activeTourId) ?? null
    : null;

  // Open booking modal preselected with a specific experience
  const handleOpenBooking = (experienceId: string) => {
    setPreSelectedExperienceId(experienceId);
    setIsBookingOpen(true);
  };

  // General booking click (pre-select current active tour detail or hero experience)
  const handleGeneralBookNow = () => {
    if (activeTourDetail) {
      handleOpenBooking(activeTourDetail.id);
    } else if (activePage === 'home') {
      const currentId = tours[heroActiveIndex]?.id || tours[0]?.id || 'nusa-penida';
      handleOpenBooking(currentId);
    } else {
      handleOpenBooking(tours[0]?.id || 'nusa-penida');
    }
  };

  const handleBookingSuccess = (booking: BookingDetails) => {
    console.log('Premium booking finalized:', booking);
  };

  const handleViewDetails = (expId: string) => {
    navigateToPath(`/tours/${encodeURIComponent(expId)}`);
  };

  const handleNavbarSetPage = (page: Page) => {
    if (activeTourId) {
      navigateToPath('/');
    }
    setActivePage(page);
  };

  const handleSelectVehicle = (vehicleId: string) => {
    setPreSelectedVehicleId(vehicleId);
    if (activeTourId) {
      navigateToPath('/');
    }
    setActivePage('rental');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="relative min-h-screen bg-neutral-950 text-gold-100 font-sans selection:bg-gold-500/20 selection:text-gold-200">
      
      {/* 1. Universal Luxury Navbar */}
      <Navbar
        activePage={activeTourDetail ? 'tours' : activePage}
        setActivePage={handleNavbarSetPage}
        onBookNow={handleGeneralBookNow}
      />

      {/* 2. Page Content Switcher Router */}
      <main className="min-h-[80vh]">
        {activeTourDetail ? (
          <div className="animate-fade-in">
            <TourDetailPage
              tour={activeTourDetail}
              onBack={() => {
                setActivePage('tours');
                navigateToPath('/');
              }}
              onBookNow={handleOpenBooking}
              onSelectTour={handleViewDetails}
            />
          </div>
        ) : (
          <>
            {activePage === 'home' && (
              <div className="animate-fade-in">
                {/* Showstopper Hero Carousel */}
                <HeroSection
                  activeIndex={heroActiveIndex}
                  setActiveIndex={setHeroActiveIndex}
                  onExploreClick={(exp) => handleOpenBooking(exp.id)}
                  onViewDetails={handleViewDetails}
                  onBookNowClick={handleGeneralBookNow}
                />

                {/* Bento Grid "Our Elite Expeditions" Quick Showcase */}
                <DestinationGrid
                  onBookNow={handleOpenBooking}
                  onViewDetails={handleViewDetails}
                />

                {/* Premium Outdoor Adventure & Wilderness Activities */}
                <ActivitySection
                  onBookNow={handleOpenBooking}
                  onViewDetails={handleViewDetails}
                />

                {/* Signature 3-Column Experience Spec Sheets */}
                <ExperienceDetails
                  onBookNow={handleOpenBooking}
                  onViewDetails={handleViewDetails}
                />

                {/* Premium Car & Motorbike Rental Section */}
                <RentalSection
                  onSelectVehicle={handleSelectVehicle}
                  onNavigateToRentalPage={() => {
                    setPreSelectedVehicleId('toyota-avanza');
                    setActivePage('rental');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />

                {/* Testimonials Review section */}
                <ReviewsSection />

                {/* Latest Articles & Travel Guides */}
                <ArticlesSection
                  compact
                  onViewAll={() => {
                    setActivePage('articles');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              </div>
            )}

            {activePage === 'tours' && (
              <div className="animate-fade-in">
                <TourCatalog
                  onBookNow={handleOpenBooking}
                  onViewDetails={handleViewDetails}
                />
              </div>
            )}

            {activePage === 'rental' && (
              <div className="animate-fade-in">
                <RentalPage initialVehicleId={preSelectedVehicleId} />
              </div>
            )}

            {activePage === 'articles' && (
              <div className="animate-fade-in">
                <ArticlesSection />
              </div>
            )}

            {activePage === 'about' && (
              <div className="animate-fade-in">
                <AboutSection />
              </div>
            )}

            {activePage === 'gallery' && (
              <div className="animate-fade-in">
                <GallerySection />
              </div>
            )}

            {activePage === 'whyus' && (
              <div className="animate-fade-in">
                <WhyUsSection />
              </div>
            )}

            {activePage === 'contact' && (
              <div className="animate-fade-in">
                <ContactSection />
              </div>
            )}
          </>
        )}
      </main>

      {/* 3. Universal Coordinates Footer */}
      <Footer onNavigateAdmin={() => navigateToPath('/admin')} />

      {/* 4. The Dynamic Booking & Checkout Modal System */}
      <BookingModal
        isOpen={isBookingOpen}
        onClose={() => setIsBookingOpen(false)}
        initialExperienceId={preSelectedExperienceId}
        onBookingSuccess={handleBookingSuccess}
      />

    </div>
  );
}

export default function App() {
  return (
    <CatalogProvider>
      <AppRouter />
    </CatalogProvider>
  );
}
