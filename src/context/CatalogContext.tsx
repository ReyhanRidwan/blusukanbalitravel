import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  getSeedAddons,
  getSeedArticles,
  getSeedSettings,
  getSeedTours,
  getSeedVehicles,
} from '../../shared/seedData';
import type {
  AppSettings,
  CatalogAddon,
  CatalogArticle,
  CatalogPublicResponse,
  CatalogTour,
  CatalogVehicle,
  DbMode,
} from '../../shared/types';
import { sanitizeExternalUrl, sanitizeWhatsappNumber } from '../../shared/urlSafety';

interface CatalogContextValue {
  tours: CatalogTour[];
  vehicles: CatalogVehicle[];
  addons: CatalogAddon[];
  articles: CatalogArticle[];
  settings: AppSettings;
  dbMode: DbMode | null;
  loading: boolean;
  synced: boolean;
  refreshCatalog: () => Promise<void>;
}

const initialTours = getSeedTours();
const initialVehicles = getSeedVehicles();
const initialAddons = getSeedAddons();
const initialArticles = getSeedArticles();
const initialSettings = getSeedSettings();

const CatalogContext = createContext<CatalogContextValue>({
  tours: initialTours,
  vehicles: initialVehicles,
  addons: initialAddons,
  articles: initialArticles,
  settings: initialSettings,
  dbMode: null,
  loading: false,
  synced: false,
  refreshCatalog: async () => {},
});

function sanitizeTourImages(tour: CatalogTour, fallbackCard: string): string[] {
  const result: string[] = [];
  if (Array.isArray(tour.images)) {
    for (const url of tour.images) {
      const safe = sanitizeExternalUrl(url);
      if (safe && !result.includes(safe)) {
        result.push(safe);
      }
    }
  }
  if (result.length === 0) {
    result.push(fallbackCard);
  }
  return result;
}

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const [tours, setTours] = useState<CatalogTour[]>(initialTours);
  const [vehicles, setVehicles] = useState<CatalogVehicle[]>(initialVehicles);
  const [addons, setAddons] = useState<CatalogAddon[]>(initialAddons);
  const [articles, setArticles] = useState<CatalogArticle[]>(initialArticles);
  const [settings, setSettings] = useState<AppSettings>(initialSettings);
  const [dbMode, setDbMode] = useState<DbMode | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [synced, setSynced] = useState<boolean>(false);

  const refreshCatalog = useCallback(async () => {
    try {
      const response = await fetch('/api/catalog', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!response.ok) return;

      const data = (await response.json()) as Partial<CatalogPublicResponse>;

      if (Array.isArray(data.tours)) {
        setTours(
          data.tours.map((t) => {
            const safeCard = sanitizeExternalUrl(t.cardImage) ?? '/bali_ocean_bg_1783528769356.jpg';
            const safeBg = sanitizeExternalUrl(t.bgImage) ?? safeCard;
            const safeDiscount =
              typeof t.discountPercent === 'number' && Number.isFinite(t.discountPercent)
                ? Math.min(95, Math.max(0, Math.round(t.discountPercent)))
                : null;
            return {
              ...t,
              bgImage: safeBg,
              cardImage: safeCard,
              images: sanitizeTourImages(t, safeCard),
              discountPercent: safeDiscount,
            };
          })
        );
      }

      if (Array.isArray(data.vehicles)) {
        setVehicles(
          data.vehicles.map((v) => ({
            ...v,
            image: sanitizeExternalUrl(v.image) ?? '/car_innova_1783582975292.jpg',
          }))
        );
      }

      if (Array.isArray(data.addons)) {
        setAddons(data.addons);
      }

      if (Array.isArray(data.articles)) {
        setArticles(
          data.articles.map((a) => ({
            ...a,
            coverImage: sanitizeExternalUrl(a.coverImage) ?? '/bali_ocean_bg_1783528769356.jpg',
          }))
        );
      }

      if (data.settings) {
        const rawGlobal = data.settings.globalDiscountPercent;
        const safeGlobal =
          typeof rawGlobal === 'number' && Number.isFinite(rawGlobal)
            ? Math.min(95, Math.max(0, Math.round(rawGlobal)))
            : initialSettings.globalDiscountPercent;
        setSettings({
          brandName: data.settings.brandName?.trim() || initialSettings.brandName,
          adminWhatsapp: sanitizeWhatsappNumber(
            data.settings.adminWhatsapp,
            initialSettings.adminWhatsapp
          ),
          usdToIdrRate:
            typeof data.settings.usdToIdrRate === 'number' && data.settings.usdToIdrRate > 0
              ? data.settings.usdToIdrRate
              : initialSettings.usdToIdrRate,
          globalDiscountPercent: safeGlobal,
        });
      }

      if (data.dbMode === 'd1' || data.dbMode === 'memory') {
        setDbMode(data.dbMode);
      }
      setSynced(true);
    } catch {
      // Keep local fallback data seamlessly when API is unavailable
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  return (
    <CatalogContext.Provider
      value={{ tours, vehicles, addons, articles, settings, dbMode, loading, synced, refreshCatalog }}
    >
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalog(): CatalogContextValue {
  return useContext(CatalogContext);
}
