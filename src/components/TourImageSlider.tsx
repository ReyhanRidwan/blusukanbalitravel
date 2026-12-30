import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { sanitizeExternalUrl } from '../../shared/urlSafety';

interface TourImageSliderProps {
  images: string[];
  alt: string;
  className?: string;
  imgClassName?: string;
  intervalMs?: number;
  loading?: 'lazy' | 'eager';
  showDots?: boolean;
  showArrows?: boolean;
  showCounter?: boolean;
  dotsPositionClass?: string;
  enableSwipe?: boolean;
  activeIndex?: number;
  onActiveIndexChange?: (index: number) => void;
}

export default function TourImageSlider({
  images,
  alt,
  className = '',
  imgClassName = 'w-full h-full object-cover',
  intervalMs = 4000,
  loading = 'lazy',
  showDots = true,
  showArrows = false,
  showCounter = false,
  dotsPositionClass = 'bottom-3 right-3',
  enableSwipe = true,
  activeIndex,
  onActiveIndexChange,
}: TourImageSliderProps) {
  const safeImages = Array.from(
    new Set(
      images
        .map((url) => sanitizeExternalUrl(url))
        .filter((url): url is string => Boolean(url))
    )
  );
  const slides = safeImages.length > 0 ? safeImages : ['/bali_ocean_bg_1783528769356.jpg'];

  const isControlled = typeof activeIndex === 'number';
  const [internalIndex, setInternalIndex] = useState(0);
  const currentSlide = isControlled
    ? Math.min(Math.max(activeIndex, 0), slides.length - 1)
    : internalIndex;

  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startXRef = useRef(0);
  const hasDraggedRef = useRef(false);
  const autoplayTickRef = useRef<number | null>(null);

  const setSlide = (nextIdx: number) => {
    const wrapped = ((nextIdx % slides.length) + slides.length) % slides.length;
    if (!isControlled) {
      setInternalIndex(wrapped);
    }
    onActiveIndexChange?.(wrapped);
  };

  useEffect(() => {
    if (!isControlled) {
      setInternalIndex(0);
    }
  }, [slides.join('|'), isControlled]);

  useEffect(() => {
    if (slides.length <= 1 || isDragging) return;
    autoplayTickRef.current = window.setInterval(() => {
      setSlide(currentSlide + 1);
    }, intervalMs);
    return () => {
      if (autoplayTickRef.current !== null) {
        window.clearInterval(autoplayTickRef.current);
      }
    };
  }, [slides.length, intervalMs, isDragging, currentSlide]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enableSwipe || slides.length <= 1 || e.button !== 0) return;
    // Ignore pointer down originating from navigation buttons
    if ((e.target as HTMLElement).closest('button')) return;
    setIsDragging(true);
    startXRef.current = e.clientX;
    hasDraggedRef.current = false;
    setDragOffset(0);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture isn't supported
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const delta = e.clientX - startXRef.current;
    if (Math.abs(delta) > 8) {
      hasDraggedRef.current = true;
    }
    setDragOffset(delta);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const threshold = 45;
    if (dragOffset < -threshold) {
      setSlide(currentSlide + 1);
    } else if (dragOffset > threshold) {
      setSlide(currentSlide - 1);
    }
    setIsDragging(false);
    setDragOffset(0);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture wasn't set
    }
  };

  const handleContainerClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (hasDraggedRef.current) {
      e.stopPropagation();
      e.preventDefault();
      hasDraggedRef.current = false;
    }
  };

  if (slides.length === 1) {
    return (
      <div className={`relative w-full h-full overflow-hidden ${className}`}>
        <img
          src={slides[0]}
          alt={alt}
          loading={loading}
          referrerPolicy="no-referrer"
          draggable={false}
          className={imgClassName}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none ${
        enableSwipe ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : ''
      } ${className}`}
      style={{ touchAction: enableSwipe ? 'pan-y' : 'auto' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onClickCapture={handleContainerClickCapture}
    >
      {/* Horizontal sliding track for smooth swipe & drag */}
      <div
        className="flex h-full w-full"
        style={{
          transform: `translateX(calc(-${currentSlide * 100}% + ${dragOffset}px))`,
          transition: isDragging ? 'none' : 'transform 550ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {slides.map((src, idx) => (
          <div key={`${src}-${idx}`} className="relative h-full w-full shrink-0">
            <img
              src={src}
              alt={`${alt} - ${idx + 1}`}
              loading={idx === 0 ? loading : 'lazy'}
              referrerPolicy="no-referrer"
              draggable={false}
              className={imgClassName}
            />
          </div>
        ))}
      </div>

      {/* Left / Right Slide Arrows */}
      {showArrows && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSlide(currentSlide - 1);
            }}
            aria-label="Foto sebelumnya"
            className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-30 flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full border border-gold-400/35 bg-neutral-950/65 text-gold-100 backdrop-blur-md hover:border-gold-400 hover:bg-neutral-950/90 hover:text-gold-300 transition active:scale-95 cursor-pointer shadow-lg"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSlide(currentSlide + 1);
            }}
            aria-label="Foto berikutnya"
            className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-30 flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full border border-gold-400/35 bg-neutral-950/65 text-gold-100 backdrop-blur-md hover:border-gold-400 hover:bg-neutral-950/90 hover:text-gold-300 transition active:scale-95 cursor-pointer shadow-lg"
          >
            <ChevronRight size={20} />
          </button>
        </>
      )}

      {/* Photo Counter Badge */}
      {showCounter && (
        <div className="absolute top-4 left-4 z-30 rounded-full border border-gold-400/25 bg-neutral-950/70 px-3 py-1 font-mono text-[11px] font-semibold text-gold-200 backdrop-blur-md shadow">
          {currentSlide + 1} / {slides.length}
        </div>
      )}

      {/* Dot Indicators */}
      {showDots && (
        <div
          className={`absolute z-30 flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1.5 backdrop-blur-sm ${dotsPositionClass}`}
          aria-label="Slide foto paket"
        >
          {slides.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSlide(idx);
              }}
              aria-label={`Foto ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === currentSlide ? 'w-5 bg-gold-400' : 'w-1.5 bg-white/50 hover:bg-white/85'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
