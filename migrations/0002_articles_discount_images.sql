-- Migration 0002: Add tour multi-image gallery, per-package discount, global discount setting, and custom articles

ALTER TABLE catalog_tours ADD COLUMN images_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE catalog_tours ADD COLUMN discount_percent REAL;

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

CREATE INDEX IF NOT EXISTS idx_catalog_articles_published_date ON catalog_articles (published, published_at DESC);

INSERT OR IGNORE INTO app_settings (setting_key, setting_value, updated_at)
VALUES ('globalDiscountPercent', '0', datetime('now'));
