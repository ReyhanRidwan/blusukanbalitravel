export interface ItineraryItem {
  time: string;
  title: string;
  desc: string;
}

export type DbMode = 'd1' | 'memory';

export interface CatalogTour {
  id: string;
  title: string;
  tagline: string;
  shortDesc: string;
  longDesc: string;
  bgImage: string;
  cardImage: string;
  /** Optional multi-photo gallery for auto-sliding tour cards */
  images: string[];
  pricePerPerson: number;
  /**
   * Per-package discount percentage (0-95).
   * - null / undefined: follow globalDiscountPercent from settings
   * - 0: explicitly no discount for this package
   * - 1..95: specific discount percent for this package
   */
  discountPercent: number | null;
  duration: string;
  location: string;
  difficulty: string;
  itinerary: ItineraryItem[];
  inclusions: string[];
  exclusions: string[];
  highlights: string[];
  rating: number;
  reviewCount: number;
  active: boolean;
  sortOrder: number;
  updatedAt?: string;
}

export interface CatalogVehicle {
  id: string;
  name: string;
  type: 'car' | 'motorbike';
  image: string;
  passengers?: number;
  transmission: string;
  engine: string;
  priceWithDriverPerDay: number;
  priceWithoutDriverPerDay: number;
  description: string;
  features: string[];
  active: boolean;
  sortOrder: number;
  updatedAt?: string;
}

export interface CatalogAddon {
  id: string;
  name: string;
  description: string;
  price: number;
  active: boolean;
  sortOrder: number;
  updatedAt?: string;
}

export interface CatalogArticle {
  id: string;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  content: string;
  coverImage: string;
  author: string;
  published: boolean;
  publishedAt: string;
  updatedAt?: string;
}

export interface AppSettings {
  brandName: string;
  adminWhatsapp: string;
  usdToIdrRate: number;
  /** Global default discount percent (0-95) applied to tours without a per-package override */
  globalDiscountPercent: number;
}

export interface CatalogPublicResponse {
  tours: CatalogTour[];
  vehicles: CatalogVehicle[];
  addons: CatalogAddon[];
  articles: CatalogArticle[];
  settings: AppSettings;
  dbMode: DbMode;
}

export interface AdminUserInfo {
  id: string;
  username: string;
  displayName: string;
  role: 'admin';
}

export interface AdminAuthStatusResponse {
  hasAdmin: boolean;
  envPasswordConfigured: boolean;
  setupLocked: boolean;
  dbMode: DbMode;
  authenticated: boolean;
  user: AdminUserInfo | null;
}

export function getEffectiveDiscountPercent(
  tour: Pick<CatalogTour, 'discountPercent'>,
  globalDiscountPercent: number
): number {
  const raw =
    typeof tour.discountPercent === 'number' && Number.isFinite(tour.discountPercent)
      ? tour.discountPercent
      : globalDiscountPercent;
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.min(95, Math.round(raw));
}

export function getDiscountedPrice(
  price: number,
  discountPercent: number
): number {
  if (!Number.isFinite(discountPercent) || discountPercent <= 0) return price;
  const clamped = Math.min(95, Math.max(0, discountPercent));
  const discounted = price * (1 - clamped / 100);
  return Math.max(0, Math.round(discounted));
}

export function getTourGalleryImages(
  tour: Pick<CatalogTour, 'cardImage' | 'bgImage' | 'images'>
): string[] {
  const list: string[] = [];
  if (Array.isArray(tour.images)) {
    for (const url of tour.images) {
      if (typeof url === 'string' && url.trim() && !list.includes(url.trim())) {
        list.push(url.trim());
      }
    }
  }
  if (list.length === 0 && tour.cardImage?.trim()) {
    list.push(tour.cardImage.trim());
  }
  if (list.length === 0 && tour.bgImage?.trim()) {
    list.push(tour.bgImage.trim());
  }
  return list;
}
