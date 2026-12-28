export interface SiteModulesConfig {
  tours: boolean;
  rental: boolean;
  addons: boolean;
  articles: boolean;
  bookings: boolean;
  settings: boolean;
}

export interface SiteConfig {
  brandName: string;
  adminSubtitle: string;
  workerName: string;
  bookingPrefix: string;
  productionUrl: string;
  allowedOrigins: string[];
  d1DatabaseName: string;
  d1DatabaseId: string;
  defaultAdminWhatsapp: string;
  defaultUsdToIdrRate: number;
  adminAccentColor: string;
  modules: SiteModulesConfig;
}

export const SITE_CONFIG: SiteConfig = {
  brandName: 'Blusukan Bali Travel',
  adminSubtitle: 'blusukanbali',
  workerName: 'blusukanbalitravel',
  bookingPrefix: 'BOK',
  productionUrl: 'https://blusukanbalitravel.reyhanridwan30.workers.dev',
  allowedOrigins: [
    'https://blusukanbalitravel.reyhanridwan30.workers.dev',
    'http://localhost:3000',
    'http://localhost:5173',
    'http://localhost:8787',
  ],
  d1DatabaseName: 'blusukan-db',
  d1DatabaseId: '408f5c2c-f9be-4fec-8b36-a0cbc94e0c86',
  defaultAdminWhatsapp: '6285739399365',
  defaultUsdToIdrRate: 16000,
  adminAccentColor: '#0369a1',
  modules: {
    tours: true,
    rental: true,
    addons: true,
    articles: true,
    bookings: false,
    settings: true,
  },
};
