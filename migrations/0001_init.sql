-- Cloudflare D1 Schema for Blusukan Bali Travel
-- Lightweight catalog, settings, and admin auth (bookings module disabled: bookings=false)

CREATE TABLE IF NOT EXISTS admin_users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  id TEXT PRIMARY KEY,
  admin_user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (admin_user_id) REFERENCES admin_users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS catalog_tours (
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
);

CREATE TABLE IF NOT EXISTS catalog_vehicles (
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
);

CREATE TABLE IF NOT EXISTS catalog_addons (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  price REAL NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS catalog_articles (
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
);

CREATE TABLE IF NOT EXISTS app_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_token_hash ON admin_sessions (token_hash);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at ON admin_sessions (expires_at);
CREATE INDEX IF NOT EXISTS idx_catalog_tours_active_order ON catalog_tours (active, sort_order);
CREATE INDEX IF NOT EXISTS idx_catalog_vehicles_active_order ON catalog_vehicles (active, sort_order);
CREATE INDEX IF NOT EXISTS idx_catalog_addons_active_order ON catalog_addons (active, sort_order);
CREATE INDEX IF NOT EXISTS idx_catalog_articles_published_date ON catalog_articles (published, published_at DESC);
