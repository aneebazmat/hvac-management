'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export interface SliderSlide {
  src: string;
  alt: string;
  badge?: string;
  title?: string;
  subtitle?: string;
}

interface ImageSliderProps {
  slides: SliderSlide[];
  aspectClassName?: string;
  autoPlayMs?: number;
  showThumbnails?: boolean;
  className?: string;
}

export function ImageSlider({
  slides,
  aspectClassName = 'aspect-[16/10]',
  autoPlayMs = 5000,
  showThumbnails = false,
  className,
}: ImageSliderProps) {
  const validSlides = React.useMemo(() => slides.filter((s) => Boolean(s.src)), [slides]);
  const [index, setIndex] = React.useState(0);
  const [paused, setPaused] = React.useState(false);

  React.useEffect(() => {
    if (index >= validSlides.length) {
      setIndex(0);
    }
  }, [index, validSlides.length]);

  React.useEffect(() => {
    if (paused || validSlides.length <= 1 || autoPlayMs <= 0) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % validSlides.length);
    }, autoPlayMs);
    return () => window.clearInterval(timer);
  }, [paused, validSlides.length, autoPlayMs]);

  if (validSlides.length === 0) {
    return null;
  }

  const current = validSlides[index] ?? validSlides[0]!;
  const hasMultiple = validSlides.length > 1;

  const goPrev = () => setIndex((prev) => (prev - 1 + validSlides.length) % validSlides.length);
  const goNext = () => setIndex((prev) => (prev + 1) % validSlides.length);

  return (
    <div
      className={cn('space-y-3', className)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div
        className={cn(
          'group relative overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xl',
          aspectClassName,
        )}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={`${current.src}-${index}`}
            initial={{ opacity: 0.35, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0.35 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="relative h-full w-full"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current.src}
              alt={current.alt}
              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
            />

            {(current.title || current.badge || current.subtitle) && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-4 pt-12 text-white">
                {current.badge && (
                  <Badge className="mb-1.5 bg-primary/90 text-[11px] text-primary-foreground shadow-sm">
                    {current.badge}
                  </Badge>
                )}
                {current.title && <p className="text-sm font-bold sm:text-base">{current.title}</p>}
                {current.subtitle && (
                  <p className="mt-0.5 line-clamp-1 text-xs text-slate-200">{current.subtitle}</p>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {hasMultiple && (
          <>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Previous slide"
              onClick={goPrev}
              className="absolute left-3 top-1/2 h-8 w-8 -translate-y-1/2 rounded-full bg-background/80 opacity-85 shadow-md backdrop-blur-sm transition-all hover:scale-105 hover:bg-background group-hover:opacity-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Next slide"
              onClick={goNext}
              className="absolute right-3 top-1/2 h-8 w-8 -translate-y-1/2 rounded-full bg-background/80 opacity-85 shadow-md backdrop-blur-sm transition-all hover:scale-105 hover:bg-background group-hover:opacity-100"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>

            <div className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-slate-950/60 px-2.5 py-1 backdrop-blur-sm">
              {validSlides.map((slide, idx) => (
                <button
                  key={`${slide.src}-${idx}`}
                  type="button"
                  aria-label={`Go to slide ${idx + 1}`}
                  onClick={() => setIndex(idx)}
                  className={cn(
                    'h-1.5 rounded-full transition-all',
                    idx === index ? 'w-5 bg-primary' : 'w-1.5 bg-white/60 hover:bg-white',
                  )}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {showThumbnails && hasMultiple && (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {validSlides.map((slide, idx) => (
            <button
              key={`${slide.src}-thumb-${idx}`}
              type="button"
              aria-label={`Preview ${slide.title || slide.alt}`}
              onClick={() => setIndex(idx)}
              className={cn(
                'overflow-hidden rounded-lg border-2 transition-all hover:-translate-y-0.5',
                idx === index
                  ? 'border-primary shadow-sm ring-2 ring-primary/25'
                  : 'border-transparent opacity-70 hover:opacity-100',
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={slide.src} alt="" className="aspect-[16/10] w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
