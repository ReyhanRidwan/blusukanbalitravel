import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  MessageCircle,
  Sparkles,
  Star,
  XCircle,
} from 'lucide-react';
import {
  getDiscountedPrice,
  getEffectiveDiscountPercent,
  getTourGalleryImages,
  type CatalogTour,
} from '../../shared/types';
import { buildWhatsappUrl } from '../../shared/urlSafety';
import { useCatalog } from '../context/CatalogContext';
import TourImageSlider from './TourImageSlider';

interface TourDetailPageProps {
  tour: CatalogTour;
  onBack: () => void;
  onBookNow: (tourId: string) => void;
  onSelectTour: (tourId: string) => void;
}

export default function TourDetailPage({
  tour,
  onBack,
  onBookNow,
  onSelectTour,
}: TourDetailPageProps) {
  const { tours, settings } = useCatalog();

  const galleryImages = getTourGalleryImages(tour);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const effectiveDiscount = getEffectiveDiscountPercent(tour, settings.globalDiscountPercent);
  const finalPrice = getDiscountedPrice(tour.pricePerPerson, effectiveDiscount);
  const savings = Math.max(0, tour.pricePerPerson - finalPrice);
  const approxIdr = Math.round(finalPrice * settings.usdToIdrRate);

  useEffect(() => {
    setActivePhotoIndex(0);
  }, [tour.id]);

  const directWaMessage = [
    `Halo *${settings.brandName}*, saya ingin bertanya tentang paket tour:`,
    `*Paket:* ${tour.title}`,
    `*Harga:* USD $${finalPrice}/orang${effectiveDiscount > 0 ? ` (Diskon -${effectiveDiscount}% dari $${tour.pricePerPerson})` : ''}`,
    `*Durasi:* ${tour.duration}`,
    `Apakah jadwal tersedia? Terima kasih!`,
  ].join('\n');
  const directWaUrl = buildWhatsappUrl(settings.adminWhatsapp, directWaMessage);

  const otherTours = tours.filter((item) => item.id !== tour.id).slice(0, 3);
  const quickBenefits = tour.inclusions.slice(0, 4);

  return (
    <div className="min-h-screen bg-neutral-950 pt-24 pb-20 text-gold-100">
      {/* Top Bar */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 mb-5 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-lg border border-gold-400/20 bg-neutral-900/70 px-4 py-2 text-xs font-mono uppercase tracking-wider text-gold-200 hover:border-gold-400/50 hover:text-gold-400 transition-colors cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>Kembali ke Paket Tour</span>
        </button>

        <div className="flex items-center gap-2 text-xs font-mono text-gold-200/60">
          <Star size={14} className="fill-gold-400 text-gold-400" />
          <span className="font-bold text-gold-200">{tour.rating.toFixed(1)}</span>
          <span>({tour.reviewCount} ulasan)</span>
          <span className="text-gold-400/40">•</span>
          <MapPin size={13} className="text-gold-400" />
          <span>{tour.location}</span>
        </div>
      </div>

      {/* Wide & Expansive Swipeable Hero Slider Banner */}
      <div className="max-w-[1440px] mx-auto px-2 sm:px-6 md:px-10 mb-6">
        <section className="relative h-[440px] sm:h-[520px] md:h-[600px] lg:h-[650px] w-full overflow-hidden rounded-2xl border border-gold-400/25 bg-neutral-900 shadow-2xl shadow-black/70">
          <TourImageSlider
            images={galleryImages}
            alt={tour.title}
            loading="eager"
            intervalMs={4500}
            enableSwipe
            showArrows={galleryImages.length > 1}
            showCounter={galleryImages.length > 1}
            showDots={galleryImages.length > 1}
            activeIndex={activePhotoIndex}
            onActiveIndexChange={setActivePhotoIndex}
            imgClassName="w-full h-full object-cover"
            dotsPositionClass="bottom-6 right-6"
          />

          {/* Lighter gradient scrim so the expansive photography shines clearly */}
          <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-neutral-950/95 via-neutral-950/30 to-transparent" />
          <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-r from-neutral-950/65 via-transparent to-transparent" />

          {/* Optional discount badge top-right */}
          {effectiveDiscount > 0 && (
            <div className="pointer-events-none absolute top-4 right-4 sm:top-5 sm:right-5 z-20 rounded-md bg-emerald-500 px-3 py-1.5 font-mono text-xs font-extrabold uppercase tracking-wider text-neutral-950 shadow-lg">
              Diskon -{effectiveDiscount}%
            </div>
          )}

          {/* Banner Text Content Bottom-Left */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 p-6 sm:p-9 md:p-12 text-left space-y-2.5 max-w-4xl">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono uppercase tracking-[0.18em] text-gold-400 font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <Car size={14} className="text-gold-400" />
                <span>{tour.tagline}</span>
              </span>
              <span className="text-gold-400/40">•</span>
              <span className="inline-flex items-center gap-1.5">
                <Clock size={14} className="text-gold-400" />
                <span>{tour.duration}</span>
              </span>
              {galleryImages.length > 1 && (
                <>
                  <span className="text-gold-400/40">•</span>
                  <span className="text-gold-200/75">Geser untuk foto lainnya</span>
                </>
              )}
            </div>

            <h1 className="font-serif text-3xl sm:text-5xl md:text-6xl font-bold uppercase tracking-wide text-gold-50 leading-[1.08] drop-shadow-lg">
              {tour.title}
            </h1>

            <p className="font-sans text-sm sm:text-base font-medium text-gold-300/95">
              {tour.location} · {tour.difficulty}
            </p>
          </div>
        </section>

        {/* Interactive Thumbnail Strip when tour has multiple photos */}
        {galleryImages.length > 1 && (
          <div className="mt-3 flex items-center gap-2.5 overflow-x-auto pb-1">
            {galleryImages.map((imgUrl, idx) => {
              const isCurrent = idx === activePhotoIndex;
              return (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActivePhotoIndex(idx)}
                  aria-label={`Tampilkan foto ${idx + 1}`}
                  className={`relative h-16 w-24 sm:h-20 sm:w-32 shrink-0 overflow-hidden rounded-xl border-2 transition-all cursor-pointer ${
                    isCurrent
                      ? 'border-gold-400 opacity-100 shadow-lg shadow-gold-500/20 scale-[1.02]'
                      : 'border-gold-400/15 opacity-55 hover:opacity-90'
                  }`}
                >
                  <img
                    src={imgUrl}
                    alt={`${tour.title} thumbnail ${idx + 1}`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 space-y-8">

        {/* Main 2-Column Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Column: Details, Highlights, Itinerary, Inclusions/Exclusions */}
          <div className="lg:col-span-8 space-y-6">
            {/* Card 1: Tentang Paket Tour Ini */}
            <section className="rounded-2xl border border-gold-400/15 bg-neutral-900/70 p-6 sm:p-8 shadow-xl shadow-black/30 text-left space-y-5">
              <h2 className="flex items-center gap-2.5 font-serif text-2xl sm:text-[26px] font-semibold text-gold-100">
                <Sparkles size={22} className="text-gold-400 shrink-0" />
                <span>Tentang Paket Tour Ini</span>
              </h2>

              <p className="font-sans text-sm sm:text-[15px] leading-relaxed text-gold-100/80 whitespace-pre-line">
                {tour.longDesc || tour.shortDesc}
              </p>

              {tour.shortDesc && (
                <div className="rounded-xl border border-gold-400/30 bg-gold-500/10 p-4 sm:p-5 flex items-start gap-3">
                  <Sparkles size={18} className="text-gold-400 shrink-0 mt-0.5" />
                  <p className="font-sans text-sm leading-relaxed text-gold-200/95">
                    {tour.shortDesc}
                  </p>
                </div>
              )}
            </section>

            {/* Card 2: TOUR HIGHLIGHTS */}
            {tour.highlights.length > 0 && (
              <section className="rounded-2xl border border-gold-400/15 bg-neutral-900/70 p-6 sm:p-8 shadow-xl shadow-black/30 text-left space-y-5">
                <h2 className="flex items-center gap-2.5 font-serif text-xl sm:text-2xl font-bold uppercase tracking-wide text-gold-100">
                  <MapPin size={21} className="text-gold-400 shrink-0" />
                  <Sparkles size={19} className="text-gold-400 shrink-0 -ml-1" />
                  <span>Tour Highlights</span>
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {tour.highlights.map((highlight, idx) => (
                    <div
                      key={`${highlight}-${idx}`}
                      className="flex items-start gap-3 rounded-xl border border-gold-400/15 bg-neutral-950/70 p-4 hover:border-gold-400/35 transition-colors"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gold-400 font-mono text-xs font-extrabold text-neutral-950 shadow-sm">
                        {idx + 1}
                      </span>
                      <p className="font-sans text-sm font-medium text-gold-100/90 leading-snug pt-0.5">
                        {highlight}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Card 3: Rencana Perjalanan (Itinerary) */}
            {tour.itinerary.length > 0 && (
              <section className="rounded-2xl border border-gold-400/15 bg-neutral-900/70 p-6 sm:p-8 shadow-xl shadow-black/30 text-left space-y-5">
                <h2 className="flex items-center gap-2.5 font-serif text-xl sm:text-2xl font-semibold text-gold-100">
                  <Clock size={21} className="text-gold-400 shrink-0" />
                  <span>Rencana Perjalanan (Itinerary)</span>
                </h2>

                <div className="relative space-y-4 pl-5 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-[1.5px] before:bg-gold-400/25">
                  {tour.itinerary.map((item, idx) => (
                    <div key={`${item.time}-${idx}`} className="relative rounded-xl border border-gold-400/10 bg-neutral-950/65 p-4">
                      <span className="absolute -left-[20px] top-5 h-3 w-3 rounded-full border-2 border-neutral-950 bg-gold-400 shadow" />
                      <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 mb-1">
                        {item.time && (
                          <span className="inline-flex w-fit items-center rounded bg-gold-400/15 border border-gold-400/25 px-2 py-0.5 font-mono text-[11px] font-semibold text-gold-300">
                            {item.time}
                          </span>
                        )}
                        <h3 className="font-serif text-base font-medium text-gold-100">
                          {item.title}
                        </h3>
                      </div>
                      {item.desc && (
                        <p className="font-sans text-xs sm:text-sm text-gold-200/70 leading-relaxed">
                          {item.desc}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Card 4: Termasuk & Tidak Termasuk */}
            {(tour.inclusions.length > 0 || tour.exclusions.length > 0) && (
              <section className="rounded-2xl border border-gold-400/15 bg-neutral-900/70 p-6 sm:p-8 shadow-xl shadow-black/30 text-left">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {tour.inclusions.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="font-serif text-lg font-semibold text-gold-100 flex items-center gap-2">
                        <CheckCircle2 size={18} className="text-emerald-400" />
                        <span>Sudah Termasuk</span>
                      </h3>
                      <ul className="space-y-2.5">
                        {tour.inclusions.map((inc, idx) => (
                          <li
                            key={`${inc}-${idx}`}
                            className="flex items-start gap-2.5 text-sm text-gold-100/80 leading-snug"
                          >
                            <CheckCircle2 size={15} className="text-emerald-400 shrink-0 mt-0.5" />
                            <span>{inc}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {tour.exclusions.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="font-serif text-lg font-semibold text-gold-100 flex items-center gap-2">
                        <XCircle size={18} className="text-gold-400/60" />
                        <span>Belum Termasuk</span>
                      </h3>
                      <ul className="space-y-2.5">
                        {tour.exclusions.map((exc, idx) => (
                          <li
                            key={`${exc}-${idx}`}
                            className="flex items-start gap-2.5 text-sm text-gold-200/60 leading-snug"
                          >
                            <XCircle size={15} className="text-gold-400/45 shrink-0 mt-0.5" />
                            <span>{exc}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>

          {/* Right Column: Sticky Pricing & CTA Card */}
          <aside className="lg:col-span-4 lg:sticky lg:top-28">
            <div className="rounded-2xl border border-gold-400/25 bg-neutral-900/85 p-6 sm:p-7 shadow-2xl shadow-black/50 text-left space-y-5">
              {/* Rate Eyebrow */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-gold-300/75 font-semibold">
                  <Car size={14} className="text-gold-400" />
                  <span>Private Tour Rate</span>
                </div>

                {/* Big Price */}
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="font-mono text-3xl sm:text-4xl font-extrabold text-gold-50 tracking-tight">
                    USD ${finalPrice}
                  </span>
                  <span className="text-sm font-sans text-gold-200/55">/ orang</span>
                  {effectiveDiscount > 0 && (
                    <span className="font-mono text-sm text-gold-200/40 line-through">
                      ${tour.pricePerPerson}
                    </span>
                  )}
                </div>

                <p className="font-mono text-xs text-gold-400 font-semibold">
                  {tour.duration} · ≈ Rp {approxIdr.toLocaleString('id-ID')}
                </p>
              </div>

              {/* Info Callout Box */}
              <div className="rounded-xl border border-gold-400/30 bg-gold-500/10 p-4 flex items-start gap-2.5">
                <Info size={16} className="text-gold-400 shrink-0 mt-0.5" />
                <p className="font-sans text-xs leading-relaxed text-gold-200">
                  {effectiveDiscount > 0 ? (
                    <>
                      <strong className="text-emerald-300">PROMO -{effectiveDiscount}% AKTIF:</strong>{' '}
                      Hemat <strong>USD ${savings}/orang</strong>. Tarif sudah termasuk layanan 100% private tour.
                    </>
                  ) : (
                    <>
                      <strong className="text-gold-300">100% PRIVATE TOUR:</strong>{' '}
                      Perjalanan eksklusif hanya untuk rombongan Anda tanpa digabung peserta lain.
                    </>
                  )}
                </p>
              </div>

              {/* Quick Benefits Checklist */}
              {quickBenefits.length > 0 && (
                <ul className="space-y-2.5 pt-1">
                  {quickBenefits.map((benefit, idx) => (
                    <li
                      key={`${benefit}-${idx}`}
                      className="flex items-start gap-2.5 text-xs sm:text-[13px] text-gold-100/80 leading-snug"
                    >
                      <CheckCircle2 size={15} className="text-emerald-400 shrink-0 mt-0.5" />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              )}

              {/* Primary CTA */}
              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={() => onBookNow(tour.id)}
                  className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl bg-gold-400 hover:bg-gold-500 px-5 py-4 font-mono text-xs uppercase tracking-[0.14em] font-extrabold text-neutral-950 shadow-lg shadow-gold-500/15 transition-all duration-300 active:scale-[0.98] cursor-pointer"
                >
                  <Calendar size={16} />
                  <span>Pesan {tour.title}</span>
                </button>

                <a
                  href={directWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-gold-400/25 bg-neutral-950/60 hover:border-emerald-400/50 hover:text-emerald-300 px-4 py-3 font-mono text-[11px] uppercase tracking-widest text-gold-200 transition-colors"
                >
                  <MessageCircle size={15} />
                  <span>Tanya via WhatsApp</span>
                </a>
              </div>
            </div>
          </aside>
        </div>

        {/* Other Packages Recommendation */}
        {otherTours.length > 0 && (
          <section className="pt-10 border-t border-gold-400/15 space-y-6">
            <div className="flex items-end justify-between gap-4">
              <div className="text-left">
                <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-gold-400 font-semibold">
                  Jelajahi Lainnya
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl text-gold-100 font-medium mt-1">
                  Paket Tour Pilihan Lain
                </h2>
              </div>
              <button
                type="button"
                onClick={onBack}
                className="hidden sm:inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-widest text-gold-400 hover:text-gold-200 cursor-pointer"
              >
                <span>Semua Paket</span>
                <ArrowRight size={13} />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {otherTours.map((item) => {
                const pct = getEffectiveDiscountPercent(item, settings.globalDiscountPercent);
                const price = getDiscountedPrice(item.pricePerPerson, pct);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTour(item.id)}
                    className="group overflow-hidden rounded-xl border border-gold-400/15 bg-neutral-900/60 text-left hover:border-gold-400/40 transition-all cursor-pointer"
                  >
                    <div className="relative h-44 overflow-hidden">
                      <img
                        src={item.cardImage}
                        alt={item.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/20 to-transparent" />
                      {pct > 0 && (
                        <span className="absolute top-3 left-3 rounded bg-emerald-500 px-2 py-0.5 font-mono text-[10px] font-extrabold text-neutral-950">
                          -{pct}%
                        </span>
                      )}
                      <span className="absolute bottom-3 left-3 rounded bg-gold-400 px-2 py-0.5 font-mono text-[9px] font-extrabold uppercase tracking-widest text-neutral-950">
                        {item.tagline}
                      </span>
                    </div>
                    <div className="p-5 space-y-2">
                      <h3 className="font-serif text-lg text-gold-100 group-hover:text-gold-300 transition-colors line-clamp-1">
                        {item.title}
                      </h3>
                      <div className="flex items-center justify-between pt-1">
                        <span className="font-mono text-xs text-gold-200/50 truncate">{item.duration}</span>
                        <span className="font-mono text-sm font-bold text-gold-300">
                          ${price}
                          <span className="text-[10px] font-normal text-gold-200/45">/pax</span>
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
