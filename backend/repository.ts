import {
  getSeedAddons,
  getSeedArticles,
  getSeedSettings,
  getSeedTours,
  getSeedVehicles,
} from '../shared/seedData.ts';
import type {
  AdminUserInfo,
  AppSettings,
  CatalogAddon,
  CatalogArticle,
  CatalogTour,
  CatalogVehicle,
  DbMode,
  ItineraryItem,
} from '../shared/types.ts';
import type { BackendEnv, D1DatabaseLike } from './types.ts';

export interface StoredAdminUser extends AdminUserInfo {
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredSession {
  id: string;
  adminUserId: string;
  tokenHash: string;
  expiresAt: string;
  createdAt: string;
}

export interface CatalogRepository {
  readonly mode: DbMode;
  ensureReady(): Promise<void>;

  // Auth & Admin Users
  countAdminUsers(): Promise<number>;
  getAdminUserByUsername(username: string): Promise<StoredAdminUser | null>;
  getAdminUserById(id: string): Promise<StoredAdminUser | null>;
  createFirstAdminUser(user: {
    id: string;
    username: string;
    displayName: string;
    passwordHash: string;
  }): Promise<{ ok: true; user: StoredAdminUser } | { ok: false; reason: 'already_exists' }>;
  ensureEnvAdminPlaceholder(): Promise<StoredAdminUser>;

  // Sessions
  createSession(session: StoredSession): Promise<void>;
  getValidSessionWithUser(tokenHash: string, nowIso: string): Promise<AdminUserInfo | null>;
  deleteSessionByTokenHash(tokenHash: string): Promise<void>;
  purgeExpiredSessions(nowIso: string): Promise<void>;

  // Tours
  listTours(includeInactive: boolean): Promise<CatalogTour[]>;
  getTourById(id: string): Promise<CatalogTour | null>;
  createTour(tour: CatalogTour): Promise<CatalogTour>;
  updateTour(id: string, patch: Partial<CatalogTour>): Promise<CatalogTour | null>;
  deleteTour(id: string): Promise<boolean>;

  // Vehicles
  listVehicles(includeInactive: boolean): Promise<CatalogVehicle[]>;
  getVehicleById(id: string): Promise<CatalogVehicle | null>;
  createVehicle(vehicle: CatalogVehicle): Promise<CatalogVehicle>;
  updateVehicle(id: string, patch: Partial<CatalogVehicle>): Promise<CatalogVehicle | null>;
  deleteVehicle(id: string): Promise<boolean>;

  // Addons
  listAddons(includeInactive: boolean): Promise<CatalogAddon[]>;
  getAddonById(id: string): Promise<CatalogAddon | null>;
  createAddon(addon: CatalogAddon): Promise<CatalogAddon>;
  updateAddon(id: string, patch: Partial<CatalogAddon>): Promise<CatalogAddon | null>;
  deleteAddon(id: string): Promise<boolean>;

  // Articles
  listArticles(includeUnpublished: boolean): Promise<CatalogArticle[]>;
  getArticleById(id: string): Promise<CatalogArticle | null>;
  createArticle(article: CatalogArticle): Promise<CatalogArticle>;
  updateArticle(id: string, patch: Partial<CatalogArticle>): Promise<CatalogArticle | null>;
  deleteArticle(id: string): Promise<boolean>;

  // Settings
  getSettings(): Promise<AppSettings>;
  updateSettings(patch: Partial<AppSettings>): Promise<AppSettings>;
}

const ENV_ADMIN_ID = 'env-admin';

function safeParseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapTourRow(row: Record<string, unknown>): CatalogTour {
  const cardImage = String(row.card_image ?? '');
  const bgImage = String(row.bg_image ?? '');
  const parsedImages = safeParseJson<string[]>(row.images_json, []);
  const images =
    Array.isArray(parsedImages) && parsedImages.length > 0
      ? parsedImages.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
      : [cardImage || bgImage].filter(Boolean);

  const rawDiscount = row.discount_percent;
  const discountPercent =
    rawDiscount === null || rawDiscount === undefined || rawDiscount === ''
      ? null
      : Number.isFinite(Number(rawDiscount))
      ? Math.min(95, Math.max(0, Number(rawDiscount)))
      : null;

  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    tagline: String(row.tagline ?? ''),
    shortDesc: String(row.short_desc ?? ''),
    longDesc: String(row.long_desc ?? ''),
    bgImage: bgImage || images[0] || '',
    cardImage: cardImage || images[0] || '',
    images,
    pricePerPerson: Number(row.price_per_person ?? 0),
    discountPercent,
    duration: String(row.duration ?? ''),
    location: String(row.location ?? ''),
    difficulty: String(row.difficulty ?? ''),
    itinerary: safeParseJson<ItineraryItem[]>(row.itinerary_json, []),
    inclusions: safeParseJson<string[]>(row.inclusions_json, []),
    exclusions: safeParseJson<string[]>(row.exclusions_json, []),
    highlights: safeParseJson<string[]>(row.highlights_json, []),
    rating: Number(row.rating ?? 5),
    reviewCount: Number(row.review_count ?? 0),
    active: Number(row.active ?? 1) === 1,
    sortOrder: Number(row.sort_order ?? 0),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapVehicleRow(row: Record<string, unknown>): CatalogVehicle {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    type: row.type === 'motorbike' ? 'motorbike' : 'car',
    image: String(row.image ?? ''),
    passengers: row.passengers === null || row.passengers === undefined ? undefined : Number(row.passengers),
    transmission: String(row.transmission ?? ''),
    engine: String(row.engine ?? ''),
    priceWithDriverPerDay: Number(row.price_with_driver_per_day ?? 0),
    priceWithoutDriverPerDay: Number(row.price_without_driver_per_day ?? 0),
    description: String(row.description ?? ''),
    features: safeParseJson<string[]>(row.features_json, []),
    active: Number(row.active ?? 1) === 1,
    sortOrder: Number(row.sort_order ?? 0),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapAddonRow(row: Record<string, unknown>): CatalogAddon {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    description: String(row.description ?? ''),
    price: Number(row.price ?? 0),
    active: Number(row.active ?? 1) === 1,
    sortOrder: Number(row.sort_order ?? 0),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapArticleRow(row: Record<string, unknown>): CatalogArticle {
  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    slug: String(row.slug ?? row.id),
    category: String(row.category ?? 'Inspirasi'),
    excerpt: String(row.excerpt ?? ''),
    content: String(row.content ?? ''),
    coverImage: String(row.cover_image ?? ''),
    author: String(row.author ?? 'Admin'),
    published: Number(row.published ?? 1) === 1,
    publishedAt: String(row.published_at ?? ''),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapAdminRow(row: Record<string, unknown>): StoredAdminUser {
  return {
    id: String(row.id),
    username: String(row.username),
    displayName: String(row.display_name),
    passwordHash: String(row.password_hash),
    role: 'admin',
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

class D1Repository implements CatalogRepository {
  readonly mode: DbMode = 'd1';
  private initialized = false;

  constructor(private readonly db: D1DatabaseLike) {}

  async ensureReady(): Promise<void> {
    if (this.initialized) return;

    await this.db.batch([
      this.db.prepare(
        `CREATE TABLE IF NOT EXISTS admin_users (
          id TEXT PRIMARY KEY,
          username TEXT NOT NULL UNIQUE,
          display_name TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'admin',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`
      ),
      this.db.prepare(
        `CREATE TABLE IF NOT EXISTS admin_sessions (
          id TEXT PRIMARY KEY,
          admin_user_id TEXT NOT NULL,
          token_hash TEXT NOT NULL UNIQUE,
          expires_at TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (admin_user_id) REFERENCES admin_users(id) ON DELETE CASCADE
        )`
      ),
      this.db.prepare(
        `CREATE TABLE IF NOT EXISTS catalog_tours (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          tagline TEXT NOT NULL,
          short_desc TEXT NOT NULL,
          long_desc TEXT NOT NULL,
          bg_image TEXT NOT NULL,
          card_image TEXT NOT NULL,
          images_json TEXT NOT NULL DEFAULT '[]',
          price_per_person REAL NOT NULL,
          discount_percent REAL,
          duration TEXT NOT NULL,
          location TEXT NOT NULL,
          difficulty TEXT NOT NULL,
          itinerary_json TEXT NOT NULL,
          inclusions_json TEXT NOT NULL,
          exclusions_json TEXT NOT NULL,
          highlights_json TEXT NOT NULL,
          rating REAL NOT NULL DEFAULT 5.0,
          review_count INTEGER NOT NULL DEFAULT 0,
          active INTEGER NOT NULL DEFAULT 1,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`
      ),
      this.db.prepare(
        `CREATE TABLE IF NOT EXISTS catalog_vehicles (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          type TEXT NOT NULL CHECK (type IN ('car', 'motorbike')),
          image TEXT NOT NULL,
          passengers INTEGER,
          transmission TEXT NOT NULL,
          engine TEXT NOT NULL,
          price_with_driver_per_day REAL NOT NULL,
          price_without_driver_per_day REAL NOT NULL,
          description TEXT NOT NULL,
          features_json TEXT NOT NULL,
          active INTEGER NOT NULL DEFAULT 1,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`
      ),
      this.db.prepare(
        `CREATE TABLE IF NOT EXISTS catalog_addons (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT NOT NULL,
          price REAL NOT NULL,
          active INTEGER NOT NULL DEFAULT 1,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`
      ),
      this.db.prepare(
        `CREATE TABLE IF NOT EXISTS catalog_articles (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          slug TEXT NOT NULL UNIQUE,
          category TEXT NOT NULL DEFAULT 'Inspirasi',
          excerpt TEXT NOT NULL DEFAULT '',
          content TEXT NOT NULL,
          cover_image TEXT NOT NULL,
          author TEXT NOT NULL DEFAULT 'Admin',
          published INTEGER NOT NULL DEFAULT 1,
          published_at TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`
      ),
      this.db.prepare(
        `CREATE TABLE IF NOT EXISTS app_settings (
          setting_key TEXT PRIMARY KEY,
          setting_value TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`
      ),
      this.db.prepare(
        `CREATE INDEX IF NOT EXISTS idx_admin_sessions_token_hash ON admin_sessions (token_hash)`
      ),
      this.db.prepare(
        `CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at ON admin_sessions (expires_at)`
      ),
      this.db.prepare(
        `CREATE INDEX IF NOT EXISTS idx_catalog_tours_active_order ON catalog_tours (active, sort_order)`
      ),
      this.db.prepare(
        `CREATE INDEX IF NOT EXISTS idx_catalog_vehicles_active_order ON catalog_vehicles (active, sort_order)`
      ),
      this.db.prepare(
        `CREATE INDEX IF NOT EXISTS idx_catalog_addons_active_order ON catalog_addons (active, sort_order)`
      ),
      this.db.prepare(
        `CREATE INDEX IF NOT EXISTS idx_catalog_articles_published_date ON catalog_articles (published, published_at DESC)`
      ),
    ]);

    // Safe column upgrade for existing D1 deployments created from migration 0001
    try {
      await this.db
        .prepare("ALTER TABLE catalog_tours ADD COLUMN images_json TEXT NOT NULL DEFAULT '[]'")
        .run();
    } catch {
      // Column already exists
    }
    try {
      await this.db
        .prepare('ALTER TABLE catalog_tours ADD COLUMN discount_percent REAL')
        .run();
    } catch {
      // Column already exists
    }

    const now = new Date().toISOString();

    const tourCountRow = await this.db
      .prepare('SELECT COUNT(*) AS cnt FROM catalog_tours')
      .first<{ cnt: number }>();
    if ((tourCountRow?.cnt ?? 0) === 0) {
      const stmts = getSeedTours().map((t) =>
        this.db
          .prepare(
            `INSERT OR IGNORE INTO catalog_tours (
              id, title, tagline, short_desc, long_desc, bg_image, card_image, images_json,
              price_per_person, discount_percent, duration, location, difficulty,
              itinerary_json, inclusions_json, exclusions_json, highlights_json,
              rating, review_count, active, sort_order, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            t.id,
            t.title,
            t.tagline,
            t.shortDesc,
            t.longDesc,
            t.bgImage,
            t.cardImage,
            JSON.stringify(t.images),
            t.pricePerPerson,
            t.discountPercent,
            t.duration,
            t.location,
            t.difficulty,
            JSON.stringify(t.itinerary),
            JSON.stringify(t.inclusions),
            JSON.stringify(t.exclusions),
            JSON.stringify(t.highlights),
            t.rating,
            t.reviewCount,
            t.active ? 1 : 0,
            t.sortOrder,
            now,
            now
          )
      );
      if (stmts.length > 0) await this.db.batch(stmts);
    }

    const vehicleCountRow = await this.db
      .prepare('SELECT COUNT(*) AS cnt FROM catalog_vehicles')
      .first<{ cnt: number }>();
    if ((vehicleCountRow?.cnt ?? 0) === 0) {
      const stmts = getSeedVehicles().map((v) =>
        this.db
          .prepare(
            `INSERT OR IGNORE INTO catalog_vehicles (
              id, name, type, image, passengers, transmission, engine,
              price_with_driver_per_day, price_without_driver_per_day,
              description, features_json, active, sort_order, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            v.id,
            v.name,
            v.type,
            v.image,
            v.passengers ?? null,
            v.transmission,
            v.engine,
            v.priceWithDriverPerDay,
            v.priceWithoutDriverPerDay,
            v.description,
            JSON.stringify(v.features),
            v.active ? 1 : 0,
            v.sortOrder,
            now,
            now
          )
      );
      if (stmts.length > 0) await this.db.batch(stmts);
    }

    const addonCountRow = await this.db
      .prepare('SELECT COUNT(*) AS cnt FROM catalog_addons')
      .first<{ cnt: number }>();
    if ((addonCountRow?.cnt ?? 0) === 0) {
      const stmts = getSeedAddons().map((a) =>
        this.db
          .prepare(
            `INSERT OR IGNORE INTO catalog_addons (
              id, name, description, price, active, sort_order, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(a.id, a.name, a.description, a.price, a.active ? 1 : 0, a.sortOrder, now, now)
      );
      if (stmts.length > 0) await this.db.batch(stmts);
    }

    const articleCountRow = await this.db
      .prepare('SELECT COUNT(*) AS cnt FROM catalog_articles')
      .first<{ cnt: number }>();
    if ((articleCountRow?.cnt ?? 0) === 0) {
      const stmts = getSeedArticles().map((art) =>
        this.db
          .prepare(
            `INSERT OR IGNORE INTO catalog_articles (
              id, title, slug, category, excerpt, content, cover_image,
              author, published, published_at, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            art.id,
            art.title,
            art.slug,
            art.category,
            art.excerpt,
            art.content,
            art.coverImage,
            art.author,
            art.published ? 1 : 0,
            art.publishedAt,
            now,
            now
          )
      );
      if (stmts.length > 0) await this.db.batch(stmts);
    }

    const defaults = getSeedSettings();
    await this.db.batch([
      this.db
        .prepare(
          'INSERT OR IGNORE INTO app_settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)'
        )
        .bind('brandName', defaults.brandName, now),
      this.db
        .prepare(
          'INSERT OR IGNORE INTO app_settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)'
        )
        .bind('adminWhatsapp', defaults.adminWhatsapp, now),
      this.db
        .prepare(
          'INSERT OR IGNORE INTO app_settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)'
        )
        .bind('usdToIdrRate', String(defaults.usdToIdrRate), now),
      this.db
        .prepare(
          'INSERT OR IGNORE INTO app_settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)'
        )
        .bind('globalDiscountPercent', String(defaults.globalDiscountPercent), now),
    ]);

    this.initialized = true;
  }

  async countAdminUsers(): Promise<number> {
    const row = await this.db
      .prepare('SELECT COUNT(*) AS cnt FROM admin_users WHERE id != ?')
      .bind(ENV_ADMIN_ID)
      .first<{ cnt: number }>();
    return Number(row?.cnt ?? 0);
  }

  async getAdminUserByUsername(username: string): Promise<StoredAdminUser | null> {
    const row = await this.db
      .prepare(
        `SELECT id, username, display_name, password_hash, role, created_at, updated_at
         FROM admin_users WHERE LOWER(username) = LOWER(?) LIMIT 1`
      )
      .bind(username)
      .first<Record<string, unknown>>();
    return row ? mapAdminRow(row) : null;
  }

  async getAdminUserById(id: string): Promise<StoredAdminUser | null> {
    const row = await this.db
      .prepare(
        `SELECT id, username, display_name, password_hash, role, created_at, updated_at
         FROM admin_users WHERE id = ? LIMIT 1`
      )
      .bind(id)
      .first<Record<string, unknown>>();
    return row ? mapAdminRow(row) : null;
  }

  async createFirstAdminUser(user: {
    id: string;
    username: string;
    displayName: string;
    passwordHash: string;
  }): Promise<{ ok: true; user: StoredAdminUser } | { ok: false; reason: 'already_exists' }> {
    const now = new Date().toISOString();
    const result = await this.db
      .prepare(
        `INSERT INTO admin_users (id, username, display_name, password_hash, role, created_at, updated_at)
         SELECT ?, ?, ?, ?, 'admin', ?, ?
         WHERE NOT EXISTS (SELECT 1 FROM admin_users WHERE id != ?)`
      )
      .bind(user.id, user.username, user.displayName, user.passwordHash, now, now, ENV_ADMIN_ID)
      .run();

    if ((result.meta?.changes ?? 0) === 0) {
      return { ok: false, reason: 'already_exists' };
    }

    return {
      ok: true,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        passwordHash: user.passwordHash,
        role: 'admin',
        createdAt: now,
        updatedAt: now,
      },
    };
  }

  async ensureEnvAdminPlaceholder(): Promise<StoredAdminUser> {
    const now = new Date().toISOString();
    await this.db
      .prepare(
        `INSERT OR IGNORE INTO admin_users (id, username, display_name, password_hash, role, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'admin', ?, ?)`
      )
      .bind(ENV_ADMIN_ID, 'admin', 'Administrator', 'env-managed', now, now)
      .run();

    const existing = await this.getAdminUserById(ENV_ADMIN_ID);
    return (
      existing ?? {
        id: ENV_ADMIN_ID,
        username: 'admin',
        displayName: 'Administrator',
        passwordHash: 'env-managed',
        role: 'admin',
        createdAt: now,
        updatedAt: now,
      }
    );
  }

  async createSession(session: StoredSession): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO admin_sessions (id, admin_user_id, token_hash, expires_at, created_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .bind(session.id, session.adminUserId, session.tokenHash, session.expiresAt, session.createdAt)
      .run();
  }

  async getValidSessionWithUser(tokenHash: string, nowIso: string): Promise<AdminUserInfo | null> {
    const row = await this.db
      .prepare(
        `SELECT u.id, u.username, u.display_name, u.role
         FROM admin_sessions s
         INNER JOIN admin_users u ON u.id = s.admin_user_id
         WHERE s.token_hash = ? AND s.expires_at > ?
         LIMIT 1`
      )
      .bind(tokenHash, nowIso)
      .first<Record<string, unknown>>();

    if (!row) return null;
    return {
      id: String(row.id),
      username: String(row.username),
      displayName: String(row.display_name),
      role: 'admin',
    };
  }

  async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
    await this.db
      .prepare('DELETE FROM admin_sessions WHERE token_hash = ?')
      .bind(tokenHash)
      .run();
  }

  async purgeExpiredSessions(nowIso: string): Promise<void> {
    await this.db
      .prepare('DELETE FROM admin_sessions WHERE expires_at <= ?')
      .bind(nowIso)
      .run();
  }

  async listTours(includeInactive: boolean): Promise<CatalogTour[]> {
    const query = includeInactive
      ? 'SELECT * FROM catalog_tours ORDER BY sort_order ASC, title ASC'
      : 'SELECT * FROM catalog_tours WHERE active = 1 ORDER BY sort_order ASC, title ASC';
    const result = await this.db.prepare(query).all<Record<string, unknown>>();
    return (result.results ?? []).map(mapTourRow);
  }

  async getTourById(id: string): Promise<CatalogTour | null> {
    const row = await this.db
      .prepare('SELECT * FROM catalog_tours WHERE id = ? LIMIT 1')
      .bind(id)
      .first<Record<string, unknown>>();
    return row ? mapTourRow(row) : null;
  }

  async createTour(tour: CatalogTour): Promise<CatalogTour> {
    const now = new Date().toISOString();
    await this.db
      .prepare(
        `INSERT INTO catalog_tours (
          id, title, tagline, short_desc, long_desc, bg_image, card_image, images_json,
          price_per_person, discount_percent, duration, location, difficulty,
          itinerary_json, inclusions_json, exclusions_json, highlights_json,
          rating, review_count, active, sort_order, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        tour.id,
        tour.title,
        tour.tagline,
        tour.shortDesc,
        tour.longDesc,
        tour.bgImage,
        tour.cardImage,
        JSON.stringify(tour.images),
        tour.pricePerPerson,
        tour.discountPercent,
        tour.duration,
        tour.location,
        tour.difficulty,
        JSON.stringify(tour.itinerary),
        JSON.stringify(tour.inclusions),
        JSON.stringify(tour.exclusions),
        JSON.stringify(tour.highlights),
        tour.rating,
        tour.reviewCount,
        tour.active ? 1 : 0,
        tour.sortOrder,
        now,
        now
      )
      .run();
    return { ...tour, updatedAt: now };
  }

  async updateTour(id: string, patch: Partial<CatalogTour>): Promise<CatalogTour | null> {
    const existing = await this.getTourById(id);
    if (!existing) return null;

    const merged: CatalogTour = {
      ...existing,
      ...patch,
      id: existing.id,
    };
    const now = new Date().toISOString();

    await this.db
      .prepare(
        `UPDATE catalog_tours SET
          title = ?, tagline = ?, short_desc = ?, long_desc = ?,
          bg_image = ?, card_image = ?, images_json = ?, price_per_person = ?, discount_percent = ?,
          duration = ?, location = ?, difficulty = ?,
          itinerary_json = ?, inclusions_json = ?, exclusions_json = ?, highlights_json = ?,
          rating = ?, review_count = ?, active = ?, sort_order = ?, updated_at = ?
         WHERE id = ?`
      )
      .bind(
        merged.title,
        merged.tagline,
        merged.shortDesc,
        merged.longDesc,
        merged.bgImage,
        merged.cardImage,
        JSON.stringify(merged.images),
        merged.pricePerPerson,
        merged.discountPercent,
        merged.duration,
        merged.location,
        merged.difficulty,
        JSON.stringify(merged.itinerary),
        JSON.stringify(merged.inclusions),
        JSON.stringify(merged.exclusions),
        JSON.stringify(merged.highlights),
        merged.rating,
        merged.reviewCount,
        merged.active ? 1 : 0,
        merged.sortOrder,
        now,
        id
      )
      .run();

    return { ...merged, updatedAt: now };
  }

  async deleteTour(id: string): Promise<boolean> {
    const res = await this.db
      .prepare('DELETE FROM catalog_tours WHERE id = ?')
      .bind(id)
      .run();
    return (res.meta?.changes ?? 0) > 0;
  }

  async listVehicles(includeInactive: boolean): Promise<CatalogVehicle[]> {
    const query = includeInactive
      ? 'SELECT * FROM catalog_vehicles ORDER BY sort_order ASC, name ASC'
      : 'SELECT * FROM catalog_vehicles WHERE active = 1 ORDER BY sort_order ASC, name ASC';
    const result = await this.db.prepare(query).all<Record<string, unknown>>();
    return (result.results ?? []).map(mapVehicleRow);
  }

  async getVehicleById(id: string): Promise<CatalogVehicle | null> {
    const row = await this.db
      .prepare('SELECT * FROM catalog_vehicles WHERE id = ? LIMIT 1')
      .bind(id)
      .first<Record<string, unknown>>();
    return row ? mapVehicleRow(row) : null;
  }

  async createVehicle(vehicle: CatalogVehicle): Promise<CatalogVehicle> {
    const now = new Date().toISOString();
    await this.db
      .prepare(
        `INSERT INTO catalog_vehicles (
          id, name, type, image, passengers, transmission, engine,
          price_with_driver_per_day, price_without_driver_per_day,
          description, features_json, active, sort_order, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        vehicle.id,
        vehicle.name,
        vehicle.type,
        vehicle.image,
        vehicle.passengers ?? null,
        vehicle.transmission,
        vehicle.engine,
        vehicle.priceWithDriverPerDay,
        vehicle.priceWithoutDriverPerDay,
        vehicle.description,
        JSON.stringify(vehicle.features),
        vehicle.active ? 1 : 0,
        vehicle.sortOrder,
        now,
        now
      )
      .run();
    return { ...vehicle, updatedAt: now };
  }

  async updateVehicle(id: string, patch: Partial<CatalogVehicle>): Promise<CatalogVehicle | null> {
    const existing = await this.getVehicleById(id);
    if (!existing) return null;

    const merged: CatalogVehicle = {
      ...existing,
      ...patch,
      id: existing.id,
    };
    const now = new Date().toISOString();

    await this.db
      .prepare(
        `UPDATE catalog_vehicles SET
          name = ?, type = ?, image = ?, passengers = ?, transmission = ?, engine = ?,
          price_with_driver_per_day = ?, price_without_driver_per_day = ?,
          description = ?, features_json = ?, active = ?, sort_order = ?, updated_at = ?
         WHERE id = ?`
      )
      .bind(
        merged.name,
        merged.type,
        merged.image,
        merged.passengers ?? null,
        merged.transmission,
        merged.engine,
        merged.priceWithDriverPerDay,
        merged.priceWithoutDriverPerDay,
        merged.description,
        JSON.stringify(merged.features),
        merged.active ? 1 : 0,
        merged.sortOrder,
        now,
        id
      )
      .run();

    return { ...merged, updatedAt: now };
  }

  async deleteVehicle(id: string): Promise<boolean> {
    const res = await this.db
      .prepare('DELETE FROM catalog_vehicles WHERE id = ?')
      .bind(id)
      .run();
    return (res.meta?.changes ?? 0) > 0;
  }

  async listAddons(includeInactive: boolean): Promise<CatalogAddon[]> {
    const query = includeInactive
      ? 'SELECT * FROM catalog_addons ORDER BY sort_order ASC, name ASC'
      : 'SELECT * FROM catalog_addons WHERE active = 1 ORDER BY sort_order ASC, name ASC';
    const result = await this.db.prepare(query).all<Record<string, unknown>>();
    return (result.results ?? []).map(mapAddonRow);
  }

  async getAddonById(id: string): Promise<CatalogAddon | null> {
    const row = await this.db
      .prepare('SELECT * FROM catalog_addons WHERE id = ? LIMIT 1')
      .bind(id)
      .first<Record<string, unknown>>();
    return row ? mapAddonRow(row) : null;
  }

  async createAddon(addon: CatalogAddon): Promise<CatalogAddon> {
    const now = new Date().toISOString();
    await this.db
      .prepare(
        `INSERT INTO catalog_addons (
          id, name, description, price, active, sort_order, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        addon.id,
        addon.name,
        addon.description,
        addon.price,
        addon.active ? 1 : 0,
        addon.sortOrder,
        now,
        now
      )
      .run();
    return { ...addon, updatedAt: now };
  }

  async updateAddon(id: string, patch: Partial<CatalogAddon>): Promise<CatalogAddon | null> {
    const existing = await this.getAddonById(id);
    if (!existing) return null;

    const merged: CatalogAddon = {
      ...existing,
      ...patch,
      id: existing.id,
    };
    const now = new Date().toISOString();

    await this.db
      .prepare(
        `UPDATE catalog_addons SET
          name = ?, description = ?, price = ?, active = ?, sort_order = ?, updated_at = ?
         WHERE id = ?`
      )
      .bind(
        merged.name,
        merged.description,
        merged.price,
        merged.active ? 1 : 0,
        merged.sortOrder,
        now,
        id
      )
      .run();

    return { ...merged, updatedAt: now };
  }

  async deleteAddon(id: string): Promise<boolean> {
    const res = await this.db
      .prepare('DELETE FROM catalog_addons WHERE id = ?')
      .bind(id)
      .run();
    return (res.meta?.changes ?? 0) > 0;
  }

  async listArticles(includeUnpublished: boolean): Promise<CatalogArticle[]> {
    const query = includeUnpublished
      ? 'SELECT * FROM catalog_articles ORDER BY published_at DESC, updated_at DESC'
      : 'SELECT * FROM catalog_articles WHERE published = 1 ORDER BY published_at DESC, updated_at DESC';
    const result = await this.db.prepare(query).all<Record<string, unknown>>();
    return (result.results ?? []).map(mapArticleRow);
  }

  async getArticleById(id: string): Promise<CatalogArticle | null> {
    const row = await this.db
      .prepare('SELECT * FROM catalog_articles WHERE id = ? OR slug = ? LIMIT 1')
      .bind(id, id)
      .first<Record<string, unknown>>();
    return row ? mapArticleRow(row) : null;
  }

  async createArticle(article: CatalogArticle): Promise<CatalogArticle> {
    const now = new Date().toISOString();
    await this.db
      .prepare(
        `INSERT INTO catalog_articles (
          id, title, slug, category, excerpt, content, cover_image,
          author, published, published_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        article.id,
        article.title,
        article.slug,
        article.category,
        article.excerpt,
        article.content,
        article.coverImage,
        article.author,
        article.published ? 1 : 0,
        article.publishedAt,
        now,
        now
      )
      .run();
    return { ...article, updatedAt: now };
  }

  async updateArticle(id: string, patch: Partial<CatalogArticle>): Promise<CatalogArticle | null> {
    const existing = await this.getArticleById(id);
    if (!existing) return null;

    const merged: CatalogArticle = {
      ...existing,
      ...patch,
      id: existing.id,
    };
    const now = new Date().toISOString();

    await this.db
      .prepare(
        `UPDATE catalog_articles SET
          title = ?, slug = ?, category = ?, excerpt = ?, content = ?,
          cover_image = ?, author = ?, published = ?, published_at = ?, updated_at = ?
         WHERE id = ?`
      )
      .bind(
        merged.title,
        merged.slug,
        merged.category,
        merged.excerpt,
        merged.content,
        merged.coverImage,
        merged.author,
        merged.published ? 1 : 0,
        merged.publishedAt,
        now,
        existing.id
      )
      .run();

    return { ...merged, updatedAt: now };
  }

  async deleteArticle(id: string): Promise<boolean> {
    const res = await this.db
      .prepare('DELETE FROM catalog_articles WHERE id = ?')
      .bind(id)
      .run();
    return (res.meta?.changes ?? 0) > 0;
  }

  async getSettings(): Promise<AppSettings> {
    const defaults = getSeedSettings();
    const res = await this.db
      .prepare('SELECT setting_key, setting_value FROM app_settings')
      .all<{ setting_key: string; setting_value: string }>();

    const map = new Map<string, string>();
    for (const row of res.results ?? []) {
      map.set(row.setting_key, row.setting_value);
    }

    const parsedRate = Number(map.get('usdToIdrRate'));
    const parsedGlobalDiscount = Number(map.get('globalDiscountPercent'));

    return {
      brandName: map.get('brandName') || defaults.brandName,
      adminWhatsapp: map.get('adminWhatsapp') || defaults.adminWhatsapp,
      usdToIdrRate: Number.isFinite(parsedRate) && parsedRate > 0 ? parsedRate : defaults.usdToIdrRate,
      globalDiscountPercent:
        Number.isFinite(parsedGlobalDiscount) && parsedGlobalDiscount >= 0
          ? Math.min(95, Math.round(parsedGlobalDiscount))
          : defaults.globalDiscountPercent,
    };
  }

  async updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
    const now = new Date().toISOString();
    const stmts = [];

    const pairs: Array<[string, string | undefined]> = [
      ['brandName', patch.brandName],
      ['adminWhatsapp', patch.adminWhatsapp],
      ['usdToIdrRate', patch.usdToIdrRate !== undefined ? String(patch.usdToIdrRate) : undefined],
      [
        'globalDiscountPercent',
        patch.globalDiscountPercent !== undefined ? String(patch.globalDiscountPercent) : undefined,
      ],
    ];

    for (const [key, value] of pairs) {
      if (value === undefined) continue;
      stmts.push(
        this.db
          .prepare(
            `INSERT INTO app_settings (setting_key, setting_value, updated_at)
             VALUES (?, ?, ?)
             ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = excluded.updated_at`
          )
          .bind(key, value, now)
      );
    }

    if (stmts.length > 0) {
      await this.db.batch(stmts);
    }

    return this.getSettings();
  }
}

interface MemoryStore {
  adminUsers: Map<string, StoredAdminUser>;
  sessions: Map<string, StoredSession>;
  tours: Map<string, CatalogTour>;
  vehicles: Map<string, CatalogVehicle>;
  addons: Map<string, CatalogAddon>;
  articles: Map<string, CatalogArticle>;
  settings: AppSettings;
}

const memoryStore: MemoryStore = {
  adminUsers: new Map(),
  sessions: new Map(),
  tours: new Map(getSeedTours().map((t) => [t.id, t])),
  vehicles: new Map(getSeedVehicles().map((v) => [v.id, v])),
  addons: new Map(getSeedAddons().map((a) => [a.id, a])),
  articles: new Map(getSeedArticles().map((art) => [art.id, art])),
  settings: getSeedSettings(),
};

class MemoryRepository implements CatalogRepository {
  readonly mode: DbMode = 'memory';

  async ensureReady(): Promise<void> {}

  async countAdminUsers(): Promise<number> {
    let count = 0;
    for (const user of memoryStore.adminUsers.values()) {
      if (user.id !== ENV_ADMIN_ID) count += 1;
    }
    return count;
  }

  async getAdminUserByUsername(username: string): Promise<StoredAdminUser | null> {
    const lower = username.toLowerCase();
    for (const user of memoryStore.adminUsers.values()) {
      if (user.username.toLowerCase() === lower) return { ...user };
    }
    return null;
  }

  async getAdminUserById(id: string): Promise<StoredAdminUser | null> {
    const user = memoryStore.adminUsers.get(id);
    return user ? { ...user } : null;
  }

  async createFirstAdminUser(user: {
    id: string;
    username: string;
    displayName: string;
    passwordHash: string;
  }): Promise<{ ok: true; user: StoredAdminUser } | { ok: false; reason: 'already_exists' }> {
    let existingCount = 0;
    for (const existing of memoryStore.adminUsers.values()) {
      if (existing.id !== ENV_ADMIN_ID) existingCount += 1;
    }
    if (existingCount > 0) {
      return { ok: false, reason: 'already_exists' };
    }
    const now = new Date().toISOString();
    const record: StoredAdminUser = {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      passwordHash: user.passwordHash,
      role: 'admin',
      createdAt: now,
      updatedAt: now,
    };
    memoryStore.adminUsers.set(record.id, record);
    return { ok: true, user: { ...record } };
  }

  async ensureEnvAdminPlaceholder(): Promise<StoredAdminUser> {
    const existing = memoryStore.adminUsers.get(ENV_ADMIN_ID);
    if (existing) return { ...existing };
    const now = new Date().toISOString();
    const record: StoredAdminUser = {
      id: ENV_ADMIN_ID,
      username: 'admin',
      displayName: 'Administrator',
      passwordHash: 'env-managed',
      role: 'admin',
      createdAt: now,
      updatedAt: now,
    };
    memoryStore.adminUsers.set(record.id, record);
    return { ...record };
  }

  async createSession(session: StoredSession): Promise<void> {
    memoryStore.sessions.set(session.tokenHash, { ...session });
  }

  async getValidSessionWithUser(tokenHash: string, nowIso: string): Promise<AdminUserInfo | null> {
    const session = memoryStore.sessions.get(tokenHash);
    if (!session || session.expiresAt <= nowIso) return null;
    const user = memoryStore.adminUsers.get(session.adminUserId);
    if (!user) return null;
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      role: 'admin',
    };
  }

  async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
    memoryStore.sessions.delete(tokenHash);
  }

  async purgeExpiredSessions(nowIso: string): Promise<void> {
    for (const [hash, session] of memoryStore.sessions.entries()) {
      if (session.expiresAt <= nowIso) {
        memoryStore.sessions.delete(hash);
      }
    }
  }

  async listTours(includeInactive: boolean): Promise<CatalogTour[]> {
    return Array.from(memoryStore.tours.values())
      .filter((t) => includeInactive || t.active)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title))
      .map((t) => ({ ...t, images: [...t.images] }));
  }

  async getTourById(id: string): Promise<CatalogTour | null> {
    const t = memoryStore.tours.get(id);
    return t ? { ...t, images: [...t.images] } : null;
  }

  async createTour(tour: CatalogTour): Promise<CatalogTour> {
    const record: CatalogTour = { ...tour, images: [...tour.images], updatedAt: new Date().toISOString() };
    memoryStore.tours.set(record.id, record);
    return { ...record };
  }

  async updateTour(id: string, patch: Partial<CatalogTour>): Promise<CatalogTour | null> {
    const existing = memoryStore.tours.get(id);
    if (!existing) return null;
    const updated: CatalogTour = {
      ...existing,
      ...patch,
      id: existing.id,
      images: patch.images ? [...patch.images] : [...existing.images],
      updatedAt: new Date().toISOString(),
    };
    memoryStore.tours.set(id, updated);
    return { ...updated };
  }

  async deleteTour(id: string): Promise<boolean> {
    return memoryStore.tours.delete(id);
  }

  async listVehicles(includeInactive: boolean): Promise<CatalogVehicle[]> {
    return Array.from(memoryStore.vehicles.values())
      .filter((v) => includeInactive || v.active)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
      .map((v) => ({ ...v }));
  }

  async getVehicleById(id: string): Promise<CatalogVehicle | null> {
    const v = memoryStore.vehicles.get(id);
    return v ? { ...v } : null;
  }

  async createVehicle(vehicle: CatalogVehicle): Promise<CatalogVehicle> {
    const record: CatalogVehicle = { ...vehicle, updatedAt: new Date().toISOString() };
    memoryStore.vehicles.set(record.id, record);
    return { ...record };
  }

  async updateVehicle(id: string, patch: Partial<CatalogVehicle>): Promise<CatalogVehicle | null> {
    const existing = memoryStore.vehicles.get(id);
    if (!existing) return null;
    const updated: CatalogVehicle = {
      ...existing,
      ...patch,
      id: existing.id,
      updatedAt: new Date().toISOString(),
    };
    memoryStore.vehicles.set(id, updated);
    return { ...updated };
  }

  async deleteVehicle(id: string): Promise<boolean> {
    return memoryStore.vehicles.delete(id);
  }

  async listAddons(includeInactive: boolean): Promise<CatalogAddon[]> {
    return Array.from(memoryStore.addons.values())
      .filter((a) => includeInactive || a.active)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
      .map((a) => ({ ...a }));
  }

  async getAddonById(id: string): Promise<CatalogAddon | null> {
    const a = memoryStore.addons.get(id);
    return a ? { ...a } : null;
  }

  async createAddon(addon: CatalogAddon): Promise<CatalogAddon> {
    const record: CatalogAddon = { ...addon, updatedAt: new Date().toISOString() };
    memoryStore.addons.set(record.id, record);
    return { ...record };
  }

  async updateAddon(id: string, patch: Partial<CatalogAddon>): Promise<CatalogAddon | null> {
    const existing = memoryStore.addons.get(id);
    if (!existing) return null;
    const updated: CatalogAddon = {
      ...existing,
      ...patch,
      id: existing.id,
      updatedAt: new Date().toISOString(),
    };
    memoryStore.addons.set(id, updated);
    return { ...updated };
  }

  async deleteAddon(id: string): Promise<boolean> {
    return memoryStore.addons.delete(id);
  }

  async listArticles(includeUnpublished: boolean): Promise<CatalogArticle[]> {
    return Array.from(memoryStore.articles.values())
      .filter((art) => includeUnpublished || art.published)
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
      .map((art) => ({ ...art }));
  }

  async getArticleById(id: string): Promise<CatalogArticle | null> {
    const direct = memoryStore.articles.get(id);
    if (direct) return { ...direct };
    for (const art of memoryStore.articles.values()) {
      if (art.slug === id) return { ...art };
    }
    return null;
  }

  async createArticle(article: CatalogArticle): Promise<CatalogArticle> {
    const record: CatalogArticle = { ...article, updatedAt: new Date().toISOString() };
    memoryStore.articles.set(record.id, record);
    return { ...record };
  }

  async updateArticle(id: string, patch: Partial<CatalogArticle>): Promise<CatalogArticle | null> {
    const existing = await this.getArticleById(id);
    if (!existing) return null;
    const updated: CatalogArticle = {
      ...existing,
      ...patch,
      id: existing.id,
      updatedAt: new Date().toISOString(),
    };
    memoryStore.articles.set(existing.id, updated);
    return { ...updated };
  }

  async deleteArticle(id: string): Promise<boolean> {
    return memoryStore.articles.delete(id);
  }

  async getSettings(): Promise<AppSettings> {
    return { ...memoryStore.settings };
  }

  async updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
    memoryStore.settings = {
      ...memoryStore.settings,
      ...patch,
    };
    return { ...memoryStore.settings };
  }
}

export function createRepository(env: BackendEnv): CatalogRepository {
  if (env.BOOKING_DB) {
    return new D1Repository(env.BOOKING_DB);
  }
  return new MemoryRepository();
}
