import { SITE_CONFIG } from '../shared/siteConfig.ts';
import {
  normalizeOrigin,
  sanitizeExternalUrl,
  sanitizeWhatsappNumber,
  slugifyId,
} from '../shared/urlSafety.ts';
import type {
  AdminAuthStatusResponse,
  AdminUserInfo,
  AppSettings,
  CatalogAddon,
  CatalogArticle,
  CatalogPublicResponse,
  CatalogTour,
  CatalogVehicle,
  ItineraryItem,
} from '../shared/types.ts';
import {
  generateRandomToken,
  hashPasswordPBKDF2,
  sha256Hex,
  timingSafeEqualStrings,
  verifyPasswordPBKDF2,
} from './crypto.ts';
import { createRepository, type CatalogRepository } from './repository.ts';
import type { BackendEnv } from './types.ts';

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_BODY_BYTES = 256 * 1024; // 256 KB

function resolveAllowedOrigin(request: Request): string {
  const allowedList = SITE_CONFIG.allowedOrigins
    .map((o) => normalizeOrigin(o))
    .filter((o): o is string => o !== null);
  const fallback = allowedList[0] ?? 'http://localhost:3000';

  const reqOrigin = normalizeOrigin(request.headers.get('Origin'));
  if (!reqOrigin) return fallback;

  if (allowedList.includes(reqOrigin)) {
    return reqOrigin;
  }

  // Allow exact same-origin requests
  const urlOrigin = normalizeOrigin(request.url);
  if (urlOrigin && reqOrigin === urlOrigin) {
    return reqOrigin;
  }

  return fallback;
}

function buildCorsHeaders(request: Request): Headers {
  const headers = new Headers();
  headers.set('Access-Control-Allow-Origin', resolveAllowedOrigin(request));
  headers.set('Vary', 'Origin');
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  headers.set('X-Content-Type-Options', 'nosniff');
  return headers;
}

function jsonResponse(request: Request, status: number, payload: unknown): Response {
  const headers = buildCorsHeaders(request);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify(payload), { status, headers });
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  const raw = await request.text();
  if (!raw) return {};
  if (raw.length > MAX_BODY_BYTES) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function extractBearerToken(request: Request): string | null {
  const auth = request.headers.get('Authorization');
  if (!auth) return null;
  const match = auth.match(/^Bearer\s+(\S+)$/i);
  return match ? match[1] : null;
}

function asNonEmptyString(val: unknown, maxLen = 2000): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > maxLen) return null;
  return trimmed;
}

function asString(val: unknown, maxLen = 2000, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function asFiniteNumber(val: unknown, min: number, max: number): number | null {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

function asStringArray(val: unknown, maxItems = 40, maxLen = 300): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function asItineraryArray(val: unknown): ItineraryItem[] {
  if (!Array.isArray(val)) return [];
  const items: ItineraryItem[] = [];
  for (const entry of val.slice(0, 30)) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const time = asString(obj.time, 60);
    const title = asString(obj.title, 160);
    const desc = asString(obj.desc, 600);
    if (time || title || desc) {
      items.push({ time, title, desc });
    }
  }
  return items;
}

async function authenticateRequest(
  request: Request,
  repo: CatalogRepository
): Promise<AdminUserInfo | null> {
  const token = extractBearerToken(request);
  if (!token || token.length < 16 || token.length > 256) return null;
  const tokenHash = await sha256Hex(token);
  return repo.getValidSessionWithUser(tokenHash, new Date().toISOString());
}

async function issueSession(repo: CatalogRepository, adminUserId: string): Promise<string> {
  const now = new Date();
  await repo.purgeExpiredSessions(now.toISOString());

  const token = generateRandomToken(32);
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();

  await repo.createSession({
    id: `sess-${generateRandomToken(12)}`,
    adminUserId,
    tokenHash,
    expiresAt,
    createdAt: now.toISOString(),
  });

  return token;
}

function parseImagesList(
  rawImages: unknown,
  fallbackPrimary?: string
): { ok: true; images: string[] } | { ok: false; error: string } {
  if (rawImages === undefined) {
    return { ok: true, images: fallbackPrimary ? [fallbackPrimary] : [] };
  }
  if (!Array.isArray(rawImages)) {
    return { ok: false, error: 'Daftar foto paket harus berupa array URL.' };
  }
  const clean: string[] = [];
  for (const entry of rawImages.slice(0, 20)) {
    if (typeof entry !== 'string') continue;
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const safe = sanitizeExternalUrl(trimmed);
    if (!safe) {
      return {
        ok: false,
        error: 'Salah satu URL foto galeri tidak valid (gunakan http/https atau path lokal /).',
      };
    }
    if (!clean.includes(safe)) {
      clean.push(safe);
    }
  }
  if (clean.length === 0 && fallbackPrimary) {
    clean.push(fallbackPrimary);
  }
  return { ok: true, images: clean };
}

function parseDiscountPercent(
  val: unknown
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (val === null || val === undefined || val === '') {
    return { ok: true, value: null };
  }
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num) || num < 0 || num > 95) {
    return { ok: false, error: 'Diskon harus berupa angka antara 0% sampai 95%.' };
  }
  return { ok: true, value: Math.round(num) };
}

function parseTourCreatePayload(body: Record<string, unknown>): { ok: true; data: CatalogTour } | { ok: false; error: string } {
  const title = asNonEmptyString(body.title, 160);
  if (!title) return { ok: false, error: 'Judul paket tour wajib diisi.' };

  const pricePerPerson = asFiniteNumber(body.pricePerPerson, 0, 100_000);
  if (pricePerPerson === null) return { ok: false, error: 'Harga per orang tidak valid.' };

  const parsedImages = parseImagesList(body.images);
  if ('error' in parsedImages) return parsedImages;

  const rawCard = body.cardImage ?? parsedImages.images[0];
  const cardImage = sanitizeExternalUrl(rawCard);
  if (!cardImage) {
    return { ok: false, error: 'URL gambar kartu tidak valid (gunakan http/https atau path lokal /).' };
  }
  const bgImage = body.bgImage ? sanitizeExternalUrl(body.bgImage) : cardImage;
  if (!bgImage) {
    return { ok: false, error: 'URL gambar latar tidak valid (gunakan http/https atau path lokal /).' };
  }

  const images = parsedImages.images.length > 0 ? parsedImages.images : [cardImage];
  if (!images.includes(cardImage)) {
    images.unshift(cardImage);
  }

  const parsedDiscount = parseDiscountPercent(body.discountPercent);
  if ('error' in parsedDiscount) return parsedDiscount;

  const rawId = typeof body.id === 'string' && body.id.trim() ? body.id : title;
  const id = slugifyId(rawId, 'tour');

  return {
    ok: true,
    data: {
      id,
      title,
      tagline: asString(body.tagline, 120, 'Private Tour'),
      shortDesc: asString(body.shortDesc, 600),
      longDesc: asString(body.longDesc, 3000) || asString(body.shortDesc, 600),
      bgImage,
      cardImage,
      images,
      pricePerPerson,
      discountPercent: parsedDiscount.value,
      duration: asString(body.duration, 100, 'Full-Day'),
      location: asString(body.location, 140, 'Bali'),
      difficulty: asString(body.difficulty, 100, 'Easy'),
      itinerary: asItineraryArray(body.itinerary),
      inclusions: asStringArray(body.inclusions),
      exclusions: asStringArray(body.exclusions),
      highlights: asStringArray(body.highlights),
      rating: asFiniteNumber(body.rating, 1, 5) ?? 5,
      reviewCount: Math.round(asFiniteNumber(body.reviewCount, 0, 1_000_000) ?? 0),
      active: typeof body.active === 'boolean' ? body.active : true,
      sortOrder: Math.round(asFiniteNumber(body.sortOrder, 0, 10_000) ?? 0),
    },
  };
}

function parseTourPatchPayload(
  body: Record<string, unknown>
): { ok: true; patch: Partial<CatalogTour> } | { ok: false; error: string } {
  const patch: Partial<CatalogTour> = {};

  if (body.title !== undefined) {
    const title = asNonEmptyString(body.title, 160);
    if (!title) return { ok: false, error: 'Judul paket tour tidak boleh kosong.' };
    patch.title = title;
  }
  if (body.tagline !== undefined) patch.tagline = asString(body.tagline, 120);
  if (body.shortDesc !== undefined) patch.shortDesc = asString(body.shortDesc, 600);
  if (body.longDesc !== undefined) patch.longDesc = asString(body.longDesc, 3000);
  if (body.cardImage !== undefined) {
    const safe = sanitizeExternalUrl(body.cardImage);
    if (!safe) return { ok: false, error: 'URL gambar kartu tidak valid.' };
    patch.cardImage = safe;
  }
  if (body.bgImage !== undefined) {
    const safe = sanitizeExternalUrl(body.bgImage);
    if (!safe) return { ok: false, error: 'URL gambar latar tidak valid.' };
    patch.bgImage = safe;
  }
  if (body.images !== undefined) {
    const parsedImages = parseImagesList(body.images, patch.cardImage);
    if ('error' in parsedImages) return parsedImages;
    patch.images = parsedImages.images;
    if (!patch.cardImage && parsedImages.images.length > 0) {
      patch.cardImage = parsedImages.images[0];
    }
  }
  if (body.discountPercent !== undefined) {
    const parsedDiscount = parseDiscountPercent(body.discountPercent);
    if ('error' in parsedDiscount) return parsedDiscount;
    patch.discountPercent = parsedDiscount.value;
  }
  if (body.pricePerPerson !== undefined) {
    const price = asFiniteNumber(body.pricePerPerson, 0, 100_000);
    if (price === null) return { ok: false, error: 'Harga per orang tidak valid.' };
    patch.pricePerPerson = price;
  }
  if (body.duration !== undefined) patch.duration = asString(body.duration, 100);
  if (body.location !== undefined) patch.location = asString(body.location, 140);
  if (body.difficulty !== undefined) patch.difficulty = asString(body.difficulty, 100);
  if (body.itinerary !== undefined) patch.itinerary = asItineraryArray(body.itinerary);
  if (body.inclusions !== undefined) patch.inclusions = asStringArray(body.inclusions);
  if (body.exclusions !== undefined) patch.exclusions = asStringArray(body.exclusions);
  if (body.highlights !== undefined) patch.highlights = asStringArray(body.highlights);
  if (body.rating !== undefined) {
    const rating = asFiniteNumber(body.rating, 1, 5);
    if (rating === null) return { ok: false, error: 'Rating harus antara 1 sampai 5.' };
    patch.rating = rating;
  }
  if (body.reviewCount !== undefined) {
    const cnt = asFiniteNumber(body.reviewCount, 0, 1_000_000);
    if (cnt === null) return { ok: false, error: 'Jumlah ulasan tidak valid.' };
    patch.reviewCount = Math.round(cnt);
  }
  if (body.active !== undefined) patch.active = Boolean(body.active);
  if (body.sortOrder !== undefined) {
    const sortOrder = asFiniteNumber(body.sortOrder, 0, 10_000);
    if (sortOrder === null) return { ok: false, error: 'Urutan tidak valid.' };
    patch.sortOrder = Math.round(sortOrder);
  }

  return { ok: true, patch };
}

function parseVehicleCreatePayload(
  body: Record<string, unknown>
): { ok: true; data: CatalogVehicle } | { ok: false; error: string } {
  const name = asNonEmptyString(body.name, 140);
  if (!name) return { ok: false, error: 'Nama kendaraan wajib diisi.' };

  const image = sanitizeExternalUrl(body.image);
  if (!image) {
    return { ok: false, error: 'URL gambar kendaraan tidak valid (gunakan http/https atau path lokal /).' };
  }

  const priceWithDriverPerDay = asFiniteNumber(body.priceWithDriverPerDay, 0, 100_000_000);
  if (priceWithDriverPerDay === null) {
    return { ok: false, error: 'Harga sewa dengan supir tidak valid.' };
  }
  const priceWithoutDriverPerDay = asFiniteNumber(body.priceWithoutDriverPerDay ?? 0, 0, 100_000_000);
  if (priceWithoutDriverPerDay === null) {
    return { ok: false, error: 'Harga sewa lepas kunci tidak valid.' };
  }

  const type = body.type === 'motorbike' ? 'motorbike' : 'car';
  const passengersRaw =
    body.passengers === undefined || body.passengers === null || body.passengers === ''
      ? undefined
      : asFiniteNumber(body.passengers, 1, 100);
  if (passengersRaw === null) {
    return { ok: false, error: 'Jumlah penumpang tidak valid.' };
  }

  const rawId = typeof body.id === 'string' && body.id.trim() ? body.id : name;
  return {
    ok: true,
    data: {
      id: slugifyId(rawId, 'vehicle'),
      name,
      type,
      image,
      passengers: passengersRaw !== undefined ? Math.round(passengersRaw) : undefined,
      transmission: asString(body.transmission, 80, 'Automatic'),
      engine: asString(body.engine, 80, '1,500 cc'),
      priceWithDriverPerDay,
      priceWithoutDriverPerDay,
      description: asString(body.description, 1000),
      features: asStringArray(body.features),
      active: typeof body.active === 'boolean' ? body.active : true,
      sortOrder: Math.round(asFiniteNumber(body.sortOrder, 0, 10_000) ?? 0),
    },
  };
}

function parseVehiclePatchPayload(
  body: Record<string, unknown>
): { ok: true; patch: Partial<CatalogVehicle> } | { ok: false; error: string } {
  const patch: Partial<CatalogVehicle> = {};

  if (body.name !== undefined) {
    const name = asNonEmptyString(body.name, 140);
    if (!name) return { ok: false, error: 'Nama kendaraan tidak boleh kosong.' };
    patch.name = name;
  }
  if (body.type !== undefined) {
    patch.type = body.type === 'motorbike' ? 'motorbike' : 'car';
  }
  if (body.image !== undefined) {
    const safe = sanitizeExternalUrl(body.image);
    if (!safe) return { ok: false, error: 'URL gambar kendaraan tidak valid.' };
    patch.image = safe;
  }
  if (body.passengers !== undefined) {
    if (body.passengers === null || body.passengers === '') {
      patch.passengers = undefined;
    } else {
      const p = asFiniteNumber(body.passengers, 1, 100);
      if (p === null) return { ok: false, error: 'Jumlah penumpang tidak valid.' };
      patch.passengers = Math.round(p);
    }
  }
  if (body.transmission !== undefined) patch.transmission = asString(body.transmission, 80);
  if (body.engine !== undefined) patch.engine = asString(body.engine, 80);
  if (body.priceWithDriverPerDay !== undefined) {
    const price = asFiniteNumber(body.priceWithDriverPerDay, 0, 100_000_000);
    if (price === null) return { ok: false, error: 'Harga sewa dengan supir tidak valid.' };
    patch.priceWithDriverPerDay = price;
  }
  if (body.priceWithoutDriverPerDay !== undefined) {
    const price = asFiniteNumber(body.priceWithoutDriverPerDay, 0, 100_000_000);
    if (price === null) return { ok: false, error: 'Harga sewa lepas kunci tidak valid.' };
    patch.priceWithoutDriverPerDay = price;
  }
  if (body.description !== undefined) patch.description = asString(body.description, 1000);
  if (body.features !== undefined) patch.features = asStringArray(body.features);
  if (body.active !== undefined) patch.active = Boolean(body.active);
  if (body.sortOrder !== undefined) {
    const sortOrder = asFiniteNumber(body.sortOrder, 0, 10_000);
    if (sortOrder === null) return { ok: false, error: 'Urutan tidak valid.' };
    patch.sortOrder = Math.round(sortOrder);
  }

  return { ok: true, patch };
}

function parseAddonCreatePayload(
  body: Record<string, unknown>
): { ok: true; data: CatalogAddon } | { ok: false; error: string } {
  const name = asNonEmptyString(body.name, 140);
  if (!name) return { ok: false, error: 'Nama add-on wajib diisi.' };

  const price = asFiniteNumber(body.price, 0, 100_000);
  if (price === null) return { ok: false, error: 'Harga add-on tidak valid.' };

  const rawId = typeof body.id === 'string' && body.id.trim() ? body.id : name;
  return {
    ok: true,
    data: {
      id: slugifyId(rawId, 'addon'),
      name,
      description: asString(body.description, 600),
      price,
      active: typeof body.active === 'boolean' ? body.active : true,
      sortOrder: Math.round(asFiniteNumber(body.sortOrder, 0, 10_000) ?? 0),
    },
  };
}

function parseAddonPatchPayload(
  body: Record<string, unknown>
): { ok: true; patch: Partial<CatalogAddon> } | { ok: false; error: string } {
  const patch: Partial<CatalogAddon> = {};
  if (body.name !== undefined) {
    const name = asNonEmptyString(body.name, 140);
    if (!name) return { ok: false, error: 'Nama add-on tidak boleh kosong.' };
    patch.name = name;
  }
  if (body.description !== undefined) patch.description = asString(body.description, 600);
  if (body.price !== undefined) {
    const price = asFiniteNumber(body.price, 0, 100_000);
    if (price === null) return { ok: false, error: 'Harga add-on tidak valid.' };
    patch.price = price;
  }
  if (body.active !== undefined) patch.active = Boolean(body.active);
  if (body.sortOrder !== undefined) {
    const sortOrder = asFiniteNumber(body.sortOrder, 0, 10_000);
    if (sortOrder === null) return { ok: false, error: 'Urutan tidak valid.' };
    patch.sortOrder = Math.round(sortOrder);
  }
  return { ok: true, patch };
}

function parseArticleCreatePayload(
  body: Record<string, unknown>
): { ok: true; data: CatalogArticle } | { ok: false; error: string } {
  const title = asNonEmptyString(body.title, 200);
  if (!title) return { ok: false, error: 'Judul artikel wajib diisi.' };

  const content = asNonEmptyString(body.content, 20000);
  if (!content) return { ok: false, error: 'Isi artikel wajib diisi.' };

  const coverImageRaw = typeof body.coverImage === 'string' ? body.coverImage.trim() : '';
  let coverImage = '/bali_ocean_bg_1783528769356.jpg';
  if (coverImageRaw) {
    const safe = sanitizeExternalUrl(coverImageRaw);
    if (!safe) {
      return {
        ok: false,
        error: 'URL gambar sampul artikel tidak valid (gunakan http/https atau path lokal /).',
      };
    }
    coverImage = safe;
  }

  const rawSlug = typeof body.slug === 'string' && body.slug.trim() ? body.slug : title;
  const slug = slugifyId(rawSlug, 'artikel');
  const rawId = typeof body.id === 'string' && body.id.trim() ? body.id : slug;
  const id = slugifyId(rawId, 'art');

  const excerptRaw = asString(body.excerpt, 400);
  const excerpt = excerptRaw || content.replace(/\s+/g, ' ').slice(0, 180);
  const publishedAt =
    typeof body.publishedAt === 'string' && body.publishedAt.trim()
      ? body.publishedAt.trim().slice(0, 40)
      : new Date().toISOString().slice(0, 10);

  return {
    ok: true,
    data: {
      id,
      title,
      slug,
      category: asString(body.category, 80, 'Panduan Wisata'),
      excerpt,
      content,
      coverImage,
      author: asString(body.author, 100, SITE_CONFIG.brandName),
      published: typeof body.published === 'boolean' ? body.published : true,
      publishedAt,
    },
  };
}

function parseArticlePatchPayload(
  body: Record<string, unknown>
): { ok: true; patch: Partial<CatalogArticle> } | { ok: false; error: string } {
  const patch: Partial<CatalogArticle> = {};
  if (body.title !== undefined) {
    const title = asNonEmptyString(body.title, 200);
    if (!title) return { ok: false, error: 'Judul artikel tidak boleh kosong.' };
    patch.title = title;
  }
  if (body.slug !== undefined) {
    const rawSlug = asString(body.slug, 160);
    if (!rawSlug) return { ok: false, error: 'Slug artikel tidak boleh kosong.' };
    patch.slug = slugifyId(rawSlug, 'artikel');
  }
  if (body.category !== undefined) patch.category = asString(body.category, 80);
  if (body.excerpt !== undefined) patch.excerpt = asString(body.excerpt, 400);
  if (body.content !== undefined) {
    const content = asNonEmptyString(body.content, 20000);
    if (!content) return { ok: false, error: 'Isi artikel tidak boleh kosong.' };
    patch.content = content;
  }
  if (body.coverImage !== undefined) {
    const raw = typeof body.coverImage === 'string' ? body.coverImage.trim() : '';
    if (!raw) {
      patch.coverImage = '/bali_ocean_bg_1783528769356.jpg';
    } else {
      const safe = sanitizeExternalUrl(raw);
      if (!safe) {
        return { ok: false, error: 'URL gambar sampul artikel tidak valid.' };
      }
      patch.coverImage = safe;
    }
  }
  if (body.author !== undefined) patch.author = asString(body.author, 100);
  if (body.published !== undefined) patch.published = Boolean(body.published);
  if (body.publishedAt !== undefined) patch.publishedAt = asString(body.publishedAt, 40);
  return { ok: true, patch };
}

export async function handleApiRequest(request: Request, env: BackendEnv): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(request) });
  }

  try {
    const repo = createRepository(env);
    await repo.ensureReady();

    // ------------------------------------------------------------------
    // PUBLIC CATALOG
    // ------------------------------------------------------------------
    if (path === '/api/catalog' && method === 'GET') {
      const [tours, vehicles, addons, articles, settings] = await Promise.all([
        SITE_CONFIG.modules.tours ? repo.listTours(false) : Promise.resolve([]),
        SITE_CONFIG.modules.rental ? repo.listVehicles(false) : Promise.resolve([]),
        SITE_CONFIG.modules.addons ? repo.listAddons(false) : Promise.resolve([]),
        SITE_CONFIG.modules.articles ? repo.listArticles(false) : Promise.resolve([]),
        repo.getSettings(),
      ]);

      const payload: CatalogPublicResponse = {
        tours,
        vehicles,
        addons,
        articles,
        settings,
        dbMode: repo.mode,
      };
      return jsonResponse(request, 200, payload);
    }

    // ------------------------------------------------------------------
    // WHATSAPP BOOKING LEAD (disabled when bookings=false)
    // ------------------------------------------------------------------
    if (path === '/api/bookings/whatsapp') {
      if (!SITE_CONFIG.modules.bookings) {
        return jsonResponse(request, 404, {
          error: 'Modul pencatatan booking dinonaktifkan pada konfigurasi situs ini.',
        });
      }
      return jsonResponse(request, 404, { error: 'Not found' });
    }

    // ------------------------------------------------------------------
    // ADMIN AUTH ROUTES
    // ------------------------------------------------------------------
    const envPassword = typeof env.ADMIN_PASSWORD === 'string' && env.ADMIN_PASSWORD.trim().length > 0
      ? env.ADMIN_PASSWORD.trim()
      : '';
    const envPasswordConfigured = envPassword.length > 0;

    if (path === '/api/admin/auth/status' && method === 'GET') {
      const adminCount = await repo.countAdminUsers();
      const user = await authenticateRequest(request, repo);
      const status: AdminAuthStatusResponse = {
        hasAdmin: adminCount > 0,
        envPasswordConfigured,
        setupLocked: adminCount > 0 || envPasswordConfigured,
        dbMode: repo.mode,
        authenticated: user !== null,
        user,
      };
      return jsonResponse(request, 200, status);
    }

    if (path === '/api/admin/auth/setup' && method === 'POST') {
      if (envPasswordConfigured) {
        return jsonResponse(request, 409, {
          error: 'Setup admin dinonaktifkan karena ADMIN_PASSWORD telah dikonfigurasi di environment.',
        });
      }

      const body = await readJsonBody(request);
      if (!body) {
        return jsonResponse(request, 400, { error: 'Format JSON tidak valid.' });
      }

      const username = asNonEmptyString(body.username ?? 'admin', 60);
      const displayName = asString(body.displayName, 100, username ?? 'Administrator');
      const password = typeof body.password === 'string' ? body.password : '';

      if (!username || !/^[a-zA-Z0-9._-]{3,60}$/.test(username)) {
        return jsonResponse(request, 400, {
          error: 'Username harus 3-60 karakter (huruf, angka, titik, underscore, atau tanda hubung).',
        });
      }
      if (password.length < 8 || password.length > 128) {
        return jsonResponse(request, 400, {
          error: 'Password admin harus 8 sampai 128 karakter.',
        });
      }

      const passwordHash = await hashPasswordPBKDF2(password);
      const created = await repo.createFirstAdminUser({
        id: `adm-${generateRandomToken(10)}`,
        username,
        displayName,
        passwordHash,
      });

      if (!created.ok) {
        return jsonResponse(request, 409, {
          error: 'Akun admin pertama sudah terdaftar. Silakan login.',
        });
      }

      const token = await issueSession(repo, created.user.id);
      return jsonResponse(request, 201, {
        token,
        user: {
          id: created.user.id,
          username: created.user.username,
          displayName: created.user.displayName,
          role: 'admin',
        },
        dbMode: repo.mode,
      });
    }

    if (path === '/api/admin/auth/login' && method === 'POST') {
      const body = await readJsonBody(request);
      if (!body) {
        return jsonResponse(request, 400, { error: 'Format JSON tidak valid.' });
      }

      const username = asString(body.username, 60, 'admin');
      const password = typeof body.password === 'string' ? body.password : '';
      if (!password) {
        return jsonResponse(request, 400, { error: 'Password wajib diisi.' });
      }

      // If ADMIN_PASSWORD env secret is configured, verify against it exclusively
      if (envPasswordConfigured) {
        const matches = await timingSafeEqualStrings(password, envPassword);
        if (!matches) {
          return jsonResponse(request, 401, { error: 'Kredensial admin tidak valid.' });
        }
        const envAdmin = await repo.ensureEnvAdminPlaceholder();
        const token = await issueSession(repo, envAdmin.id);
        return jsonResponse(request, 200, {
          token,
          user: {
            id: envAdmin.id,
            username: envAdmin.username,
            displayName: envAdmin.displayName,
            role: 'admin',
          },
          dbMode: repo.mode,
        });
      }

      const stored = await repo.getAdminUserByUsername(username);
      if (!stored) {
        return jsonResponse(request, 401, { error: 'Username atau password salah.' });
      }

      const valid = await verifyPasswordPBKDF2(password, stored.passwordHash);
      if (!valid) {
        return jsonResponse(request, 401, { error: 'Username atau password salah.' });
      }

      const token = await issueSession(repo, stored.id);
      return jsonResponse(request, 200, {
        token,
        user: {
          id: stored.id,
          username: stored.username,
          displayName: stored.displayName,
          role: 'admin',
        },
        dbMode: repo.mode,
      });
    }

    if (path === '/api/admin/auth/logout' && method === 'POST') {
      const token = extractBearerToken(request);
      if (token) {
        const tokenHash = await sha256Hex(token);
        await repo.deleteSessionByTokenHash(tokenHash);
      }
      return jsonResponse(request, 200, { ok: true });
    }

    // ------------------------------------------------------------------
    // PROTECTED ADMIN ROUTES (require valid Bearer session token)
    // ------------------------------------------------------------------
    if (path.startsWith('/api/admin/')) {
      const authUser = await authenticateRequest(request, repo);
      if (!authUser) {
        return jsonResponse(request, 401, { error: 'Sesi tidak valid atau telah berakhir. Silakan login.' });
      }

      // Disabled bookings module check (after auth so unauthenticated requests always get 401)
      if (path === '/api/admin/bookings' || path.startsWith('/api/admin/bookings/')) {
        if (!SITE_CONFIG.modules.bookings) {
          return jsonResponse(request, 404, { error: 'Modul bookings dinonaktifkan.' });
        }
      }

      // SETTINGS
      if (path === '/api/admin/settings') {
        if (!SITE_CONFIG.modules.settings) {
          return jsonResponse(request, 404, { error: 'Modul settings dinonaktifkan.' });
        }
        if (method === 'GET') {
          const settings = await repo.getSettings();
          return jsonResponse(request, 200, { settings, dbMode: repo.mode });
        }
        if (method === 'PUT' || method === 'PATCH') {
          const body = await readJsonBody(request);
          if (!body) return jsonResponse(request, 400, { error: 'Format JSON tidak valid.' });

          const patch: Partial<AppSettings> = {};
          if (body.brandName !== undefined) {
            const name = asNonEmptyString(body.brandName, 120);
            if (!name) return jsonResponse(request, 400, { error: 'Nama brand tidak boleh kosong.' });
            patch.brandName = name;
          }
          if (body.adminWhatsapp !== undefined) {
            const rawWa = typeof body.adminWhatsapp === 'string' ? body.adminWhatsapp : '';
            const digits = rawWa.replace(/\D/g, '');
            if (digits.length < 8 || digits.length > 16) {
              return jsonResponse(request, 400, {
                error: 'Nomor WhatsApp harus terdiri dari 8-16 digit angka (contoh: 6285739399365).',
              });
            }
            patch.adminWhatsapp = sanitizeWhatsappNumber(digits);
          }
          if (body.usdToIdrRate !== undefined) {
            const rate = asFiniteNumber(body.usdToIdrRate, 1000, 100_000);
            if (rate === null) {
              return jsonResponse(request, 400, { error: 'Kurs USD ke IDR tidak valid (1.000 - 100.000).' });
            }
            patch.usdToIdrRate = Math.round(rate);
          }
          if (body.globalDiscountPercent !== undefined) {
            const discount = asFiniteNumber(body.globalDiscountPercent, 0, 95);
            if (discount === null) {
              return jsonResponse(request, 400, {
                error: 'Diskon global harus berupa angka antara 0% sampai 95%.',
              });
            }
            patch.globalDiscountPercent = Math.round(discount);
          }

          const settings = await repo.updateSettings(patch);
          return jsonResponse(request, 200, { settings, dbMode: repo.mode });
        }
      }

      // TOURS CRUD
      if (path === '/api/admin/tours' || path.startsWith('/api/admin/tours/')) {
        if (!SITE_CONFIG.modules.tours) {
          return jsonResponse(request, 404, { error: 'Modul tours dinonaktifkan.' });
        }
        const tourId = path.startsWith('/api/admin/tours/')
          ? decodeURIComponent(path.slice('/api/admin/tours/'.length))
          : null;

        if (!tourId && method === 'GET') {
          const tours = await repo.listTours(true);
          return jsonResponse(request, 200, { tours, dbMode: repo.mode });
        }
        if (!tourId && method === 'POST') {
          const body = await readJsonBody(request);
          if (!body) return jsonResponse(request, 400, { error: 'Format JSON tidak valid.' });
          const parsed = parseTourCreatePayload(body);
          if ('error' in parsed) return jsonResponse(request, 400, { error: parsed.error });

          const exists = await repo.getTourById(parsed.data.id);
          if (exists) {
            return jsonResponse(request, 409, { error: `Paket tour dengan ID "${parsed.data.id}" sudah ada.` });
          }

          const created = await repo.createTour(parsed.data);
          return jsonResponse(request, 201, { tour: created });
        }
        if (tourId && method === 'GET') {
          const tour = await repo.getTourById(tourId);
          if (!tour) return jsonResponse(request, 404, { error: 'Paket tour tidak ditemukan.' });
          return jsonResponse(request, 200, { tour });
        }
        if (tourId && (method === 'PUT' || method === 'PATCH')) {
          const body = await readJsonBody(request);
          if (!body) return jsonResponse(request, 400, { error: 'Format JSON tidak valid.' });
          const parsed = parseTourPatchPayload(body);
          if ('error' in parsed) return jsonResponse(request, 400, { error: parsed.error });

          const updated = await repo.updateTour(tourId, parsed.patch);
          if (!updated) return jsonResponse(request, 404, { error: 'Paket tour tidak ditemukan.' });
          return jsonResponse(request, 200, { tour: updated });
        }
        if (tourId && method === 'DELETE') {
          const deleted = await repo.deleteTour(tourId);
          if (!deleted) return jsonResponse(request, 404, { error: 'Paket tour tidak ditemukan.' });
          return jsonResponse(request, 200, { ok: true, id: tourId });
        }
      }

      // VEHICLES CRUD
      if (path === '/api/admin/vehicles' || path.startsWith('/api/admin/vehicles/')) {
        if (!SITE_CONFIG.modules.rental) {
          return jsonResponse(request, 404, { error: 'Modul rental dinonaktifkan.' });
        }
        const vehicleId = path.startsWith('/api/admin/vehicles/')
          ? decodeURIComponent(path.slice('/api/admin/vehicles/'.length))
          : null;

        if (!vehicleId && method === 'GET') {
          const vehicles = await repo.listVehicles(true);
          return jsonResponse(request, 200, { vehicles, dbMode: repo.mode });
        }
        if (!vehicleId && method === 'POST') {
          const body = await readJsonBody(request);
          if (!body) return jsonResponse(request, 400, { error: 'Format JSON tidak valid.' });
          const parsed = parseVehicleCreatePayload(body);
          if ('error' in parsed) return jsonResponse(request, 400, { error: parsed.error });

          const exists = await repo.getVehicleById(parsed.data.id);
          if (exists) {
            return jsonResponse(request, 409, { error: `Kendaraan dengan ID "${parsed.data.id}" sudah ada.` });
          }

          const created = await repo.createVehicle(parsed.data);
          return jsonResponse(request, 201, { vehicle: created });
        }
        if (vehicleId && method === 'GET') {
          const vehicle = await repo.getVehicleById(vehicleId);
          if (!vehicle) return jsonResponse(request, 404, { error: 'Kendaraan tidak ditemukan.' });
          return jsonResponse(request, 200, { vehicle });
        }
        if (vehicleId && (method === 'PUT' || method === 'PATCH')) {
          const body = await readJsonBody(request);
          if (!body) return jsonResponse(request, 400, { error: 'Format JSON tidak valid.' });
          const parsed = parseVehiclePatchPayload(body);
          if ('error' in parsed) return jsonResponse(request, 400, { error: parsed.error });

          const updated = await repo.updateVehicle(vehicleId, parsed.patch);
          if (!updated) return jsonResponse(request, 404, { error: 'Kendaraan tidak ditemukan.' });
          return jsonResponse(request, 200, { vehicle: updated });
        }
        if (vehicleId && method === 'DELETE') {
          const deleted = await repo.deleteVehicle(vehicleId);
          if (!deleted) return jsonResponse(request, 404, { error: 'Kendaraan tidak ditemukan.' });
          return jsonResponse(request, 200, { ok: true, id: vehicleId });
        }
      }

      // ADDONS CRUD
      if (path === '/api/admin/addons' || path.startsWith('/api/admin/addons/')) {
        if (!SITE_CONFIG.modules.addons) {
          return jsonResponse(request, 404, { error: 'Modul addons dinonaktifkan.' });
        }
        const addonId = path.startsWith('/api/admin/addons/')
          ? decodeURIComponent(path.slice('/api/admin/addons/'.length))
          : null;

        if (!addonId && method === 'GET') {
          const addons = await repo.listAddons(true);
          return jsonResponse(request, 200, { addons, dbMode: repo.mode });
        }
        if (!addonId && method === 'POST') {
          const body = await readJsonBody(request);
          if (!body) return jsonResponse(request, 400, { error: 'Format JSON tidak valid.' });
          const parsed = parseAddonCreatePayload(body);
          if ('error' in parsed) return jsonResponse(request, 400, { error: parsed.error });

          const exists = await repo.getAddonById(parsed.data.id);
          if (exists) {
            return jsonResponse(request, 409, { error: `Add-on dengan ID "${parsed.data.id}" sudah ada.` });
          }

          const created = await repo.createAddon(parsed.data);
          return jsonResponse(request, 201, { addon: created });
        }
        if (addonId && method === 'GET') {
          const addon = await repo.getAddonById(addonId);
          if (!addon) return jsonResponse(request, 404, { error: 'Add-on tidak ditemukan.' });
          return jsonResponse(request, 200, { addon });
        }
        if (addonId && (method === 'PUT' || method === 'PATCH')) {
          const body = await readJsonBody(request);
          if (!body) return jsonResponse(request, 400, { error: 'Format JSON tidak valid.' });
          const parsed = parseAddonPatchPayload(body);
          if ('error' in parsed) return jsonResponse(request, 400, { error: parsed.error });

          const updated = await repo.updateAddon(addonId, parsed.patch);
          if (!updated) return jsonResponse(request, 404, { error: 'Add-on tidak ditemukan.' });
          return jsonResponse(request, 200, { addon: updated });
        }
        if (addonId && method === 'DELETE') {
          const deleted = await repo.deleteAddon(addonId);
          if (!deleted) return jsonResponse(request, 404, { error: 'Add-on tidak ditemukan.' });
          return jsonResponse(request, 200, { ok: true, id: addonId });
        }
      }

      // ARTICLES CRUD
      if (path === '/api/admin/articles' || path.startsWith('/api/admin/articles/')) {
        if (!SITE_CONFIG.modules.articles) {
          return jsonResponse(request, 404, { error: 'Modul articles dinonaktifkan.' });
        }
        const articleId = path.startsWith('/api/admin/articles/')
          ? decodeURIComponent(path.slice('/api/admin/articles/'.length))
          : null;

        if (!articleId && method === 'GET') {
          const articles = await repo.listArticles(true);
          return jsonResponse(request, 200, { articles, dbMode: repo.mode });
        }
        if (!articleId && method === 'POST') {
          const body = await readJsonBody(request);
          if (!body) return jsonResponse(request, 400, { error: 'Format JSON tidak valid.' });
          const parsed = parseArticleCreatePayload(body);
          if ('error' in parsed) return jsonResponse(request, 400, { error: parsed.error });

          const allArticles = await repo.listArticles(true);
          if (allArticles.some((a) => a.id === parsed.data.id)) {
            return jsonResponse(request, 409, {
              error: `Artikel dengan ID "${parsed.data.id}" sudah ada.`,
            });
          }
          if (allArticles.some((a) => a.slug === parsed.data.slug)) {
            return jsonResponse(request, 409, {
              error: `Slug "${parsed.data.slug}" sudah digunakan artikel lain.`,
            });
          }

          const created = await repo.createArticle(parsed.data);
          return jsonResponse(request, 201, { article: created });
        }
        if (articleId && method === 'GET') {
          const article = await repo.getArticleById(articleId);
          if (!article) return jsonResponse(request, 404, { error: 'Artikel tidak ditemukan.' });
          return jsonResponse(request, 200, { article });
        }
        if (articleId && (method === 'PUT' || method === 'PATCH')) {
          const body = await readJsonBody(request);
          if (!body) return jsonResponse(request, 400, { error: 'Format JSON tidak valid.' });
          const parsed = parseArticlePatchPayload(body);
          if ('error' in parsed) return jsonResponse(request, 400, { error: parsed.error });

          if (parsed.patch.slug) {
            const allArticles = await repo.listArticles(true);
            if (allArticles.some((a) => a.slug === parsed.patch.slug && a.id !== articleId)) {
              return jsonResponse(request, 409, {
                error: `Slug "${parsed.patch.slug}" sudah digunakan artikel lain.`,
              });
            }
          }

          const updated = await repo.updateArticle(articleId, parsed.patch);
          if (!updated) return jsonResponse(request, 404, { error: 'Artikel tidak ditemukan.' });
          return jsonResponse(request, 200, { article: updated });
        }
        if (articleId && method === 'DELETE') {
          const deleted = await repo.deleteArticle(articleId);
          if (!deleted) return jsonResponse(request, 404, { error: 'Artikel tidak ditemukan.' });
          return jsonResponse(request, 200, { ok: true, id: articleId });
        }
      }
    }

    return jsonResponse(request, 404, { error: 'Endpoint API tidak ditemukan.' });
  } catch (err) {
    console.error('API Error:', err);
    return jsonResponse(request, 500, { error: 'Terjadi kesalahan internal pada server.' });
  }
}
