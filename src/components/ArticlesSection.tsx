import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Calendar, FileText, User, X } from 'lucide-react';
import type { CatalogArticle } from '../../shared/types';
import { useCatalog } from '../context/CatalogContext';

interface ArticlesSectionProps {
  compact?: boolean;
  onViewAll?: () => void;
}

export default function ArticlesSection({ compact = false, onViewAll }: ArticlesSectionProps) {
  const { articles } = useCatalog();
  const [selectedArticle, setSelectedArticle] = useState<CatalogArticle | null>(null);

  const visibleArticles = compact ? articles.slice(0, 3) : articles;

  if (visibleArticles.length === 0 && compact) {
    return null;
  }

  const formatDate = (isoDate: string) => {
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) return isoDate;
    return parsed.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  const renderParagraphs = (content: string) => {
    return content
      .split(/\n{2,}/)
      .map((chunk) => chunk.trim())
      .filter(Boolean)
      .map((paragraph, idx) => (
        <p key={idx} className="font-sans text-sm md:text-[15px] leading-relaxed text-gold-100/80 whitespace-pre-line">
          {paragraph}
        </p>
      ));
  };

  return (
    <section
      id="articles"
      className={`${compact ? 'py-24 border-t border-gold-500/10' : 'pt-28 pb-24 min-h-screen'} bg-neutral-950 px-6 md:px-12`}
    >
      <div className="max-w-7xl mx-auto">
        <div className={compact ? 'flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14' : 'text-center max-w-3xl mx-auto space-y-4 mb-16'}>
          <div className={compact ? 'space-y-3 text-left' : 'space-y-4'}>
            <span className="font-mono text-xs uppercase tracking-[0.25em] text-gold-400 font-bold bg-gold-500/5 px-4 py-1.5 border border-gold-400/15 rounded-full inline-block">
              Jurnal & Panduan Wisata
            </span>
            {compact ? (
              <h2 className="font-serif text-3xl md:text-5xl text-gold-100 font-medium tracking-wide">
                Artikel & Inspirasi Bali
              </h2>
            ) : (
              <h1 className="font-serif text-4xl md:text-6xl text-gold-100 font-medium tracking-wide">
                Artikel & Panduan Liburan Bali
              </h1>
            )}
            <p className="font-sans text-sm text-gold-200/60 max-w-2xl leading-relaxed font-light">
              Tips rute privat, rekomendasi destinasi tersembunyi, dan panduan praktis agar liburan Anda di Pulau Dewata berjalan sempurna.
            </p>
          </div>

          {compact && onViewAll && articles.length > 3 && (
            <button
              type="button"
              onClick={onViewAll}
              className="inline-flex shrink-0 items-center gap-2 border border-gold-400/30 hover:border-gold-400 text-gold-300 hover:text-gold-100 font-mono text-xs uppercase tracking-widest px-6 py-3 rounded-sm transition-all cursor-pointer"
            >
              <span>Semua Artikel</span>
              <ArrowRight size={13} />
            </button>
          )}
        </div>

        {visibleArticles.length === 0 ? (
          <div className="py-24 text-center space-y-3">
            <FileText className="w-10 h-10 text-gold-400/25 mx-auto" />
            <h3 className="font-serif text-xl text-gold-200">Belum ada artikel diterbitkan</h3>
            <p className="text-sm text-gold-200/50">
              Artikel panduan wisata terbaru akan segera hadir di sini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {visibleArticles.map((article, idx) => (
              <motion.article
                key={article.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.5, delay: idx * 0.06 }}
                className="bg-neutral-900/45 border border-gold-400/10 hover:border-gold-400/30 rounded-lg overflow-hidden flex flex-col justify-between group transition-all duration-500 shadow-lg"
              >
                <div className="relative h-56 overflow-hidden bg-neutral-900">
                  <img
                    src={article.coverImage}
                    alt={article.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/20 to-transparent" />
                  <div className="absolute bottom-4 left-4">
                    <span className="inline-flex items-center bg-gold-400 text-neutral-950 text-[9px] font-mono font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-sm">
                      {article.category}
                    </span>
                  </div>
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between text-left space-y-5">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-gold-200/45">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar size={12} className="text-gold-400" />
                        {formatDate(article.publishedAt)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <User size={12} className="text-gold-400" />
                        {article.author}
                      </span>
                    </div>

                    <h3 className="font-serif text-xl text-gold-100 group-hover:text-gold-300 transition-colors leading-snug line-clamp-2">
                      {article.title}
                    </h3>

                    <p className="font-sans text-xs md:text-sm text-gold-200/60 leading-relaxed line-clamp-3">
                      {article.excerpt}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedArticle(article)}
                    className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-gold-400 hover:text-gold-200 font-semibold pt-4 border-t border-gold-900/15 transition-colors cursor-pointer"
                  >
                    <span>Baca Selengkapnya</span>
                    <ArrowRight size={13} className="transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </div>

      {/* Safe Reader Modal (plain React text paragraphs, no raw HTML injection) */}
      {selectedArticle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
          onClick={() => setSelectedArticle(null)}
        >
          <div
            className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-gold-400/25 bg-neutral-950 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-56 md:h-72 shrink-0 overflow-hidden">
              <img
                src={selectedArticle.coverImage}
                alt={selectedArticle.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/35 to-transparent" />
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                aria-label="Tutup artikel"
                className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/65 border border-gold-400/25 text-gold-100 hover:text-gold-400 transition cursor-pointer"
              >
                <X size={18} />
              </button>
              <div className="absolute bottom-5 left-6 right-6 text-left space-y-2">
                <span className="inline-flex items-center bg-gold-400 text-neutral-950 text-[10px] font-mono font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-sm">
                  {selectedArticle.category}
                </span>
                <h2 className="font-serif text-2xl md:text-3xl text-gold-100 leading-tight">
                  {selectedArticle.title}
                </h2>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-6 md:px-8 space-y-5 text-left">
              <div className="flex flex-wrap items-center gap-4 pb-4 border-b border-gold-900/20 text-xs font-mono text-gold-300/60">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar size={13} className="text-gold-400" />
                  {formatDate(selectedArticle.publishedAt)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <User size={13} className="text-gold-400" />
                  {selectedArticle.author}
                </span>
              </div>

              <div className="space-y-4">{renderParagraphs(selectedArticle.content)}</div>

              <div className="pt-6 border-t border-gold-900/20 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedArticle(null)}
                  className="border border-gold-400/30 hover:border-gold-400 text-gold-200 font-mono text-xs uppercase tracking-widest px-6 py-2.5 rounded-sm transition cursor-pointer"
                >
                  Tutup Artikel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
