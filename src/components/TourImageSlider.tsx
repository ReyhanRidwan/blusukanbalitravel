import React, { useEffect, useState } from 'react';
import { sanitizeExternalUrl } from '../../shared/urlSafety';

interface TourImageSliderProps {
  images: string[];
  alt: string;
  className?: string;
  imgClassName?: string;
  intervalMs?: number;
  loading?: 'lazy' | 'eager';
  showDots?: boolean;
  dotsPositionClass?: string;
}

export default function TourImageSlider({
  images,
  alt,
  className = '',
  imgClassName = 'w-full h-full object-cover',
  intervalMs = 3500,
  loading = 'lazy',
  showDots = true,
  dotsPositionClass = 'bottom-3 right-3',
}: TourImageSliderProps) {
  const safeImages = Array.from(
    new Set(
      images
        .map((url) => sanitizeExternalUrl(url))
        .filter((url): url is string => Boolean(url))
    )
  );
  const slides = safeImages.length > 0 ? safeImages : ['/bali_ocean_bg_1783528769356.jpg'];
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    setActiveSlide(0);
  }, [slides.join('|')]);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [slides.length, intervalMs]);

  if (slides.length === 1) {
    return (
      <div className={`relative w-full h-full overflow-hidden ${className}`}>
        <img
          src={slides[0]}
          alt={alt}
          loading={loading}
          referrerPolicy="no-referrer"
          className={imgClassName}
        />
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full overflow-hidden ${className}`}>
      {slides.map((src, idx) => (
        <img
          key={`${src}-${idx}`}
          src={src}
          alt={`${alt} - ${idx + 1}`}
          loading={idx === 0 ? loading : 'lazy'}
          referrerPolicy="no-referrer"
          className={`absolute inset-0 ${imgClassName} transition-opacity duration-700 ease-in-out ${
            idx === activeSlide ? 'opacity-100 z-[1]' : 'opacity-0 z-0'
          }`}
        />
      ))}

      {showDots && (
        <div
          className={`absolute z-20 flex items-center gap-1 rounded-full bg-black/50 px-2 py-1 backdrop-blur-sm ${dotsPositionClass}`}
          aria-label="Slide foto paket"
        >
          {slides.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveSlide(idx);
              }}
              aria-label={`Foto ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === activeSlide ? 'w-4 bg-gold-400' : 'w-1.5 bg-white/50 hover:bg-white/80'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
