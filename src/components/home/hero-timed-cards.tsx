'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type TouchEvent,
} from 'react';
import Link from 'next/link';
import { SiteHeader } from '@/components/layout/site-header';
import { buttonVariants } from '@/components/ui/button';
import { ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon } from '@/components/ui/icons';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { cn } from '@/lib/format';
import { HOME_RESTORED_EVENT } from '@/lib/home-return';
import { venueHref } from '@/lib/store';
import type { HeroSlideItem, VenueSearchFilters } from '@/lib/venues';
import { HeroSearchForm } from './hero-search-form';

export const SLIDE_DURATION_MS = 5000;
const INTRO_STORAGE_KEY = 'lp-home-intro-played';

export interface HeroTimedCardsProps {
  slides: HeroSlideItem[];
  kecamatans: string[];
  dateOptions: string[];
  /** `null` saat build/hydration (tanggal baru diketahui di browser). */
  todayStr: string | null;
  initialFilters: VenueSearchFilters | null;
  /** Kunci untuk mengisi ulang form cari saat filter di URL berubah. */
  searchFormKey: string;
  fallbackCounts: { venueCount: number; kecamatanCount: number };
  defaultHeroImageUrl: string | null;
}

/**
 * Hero beranda dengan pola Timed Cards Opening (PRD §7.1 & DESIGN.md §9.2–9.5).
 * Seluruh elemen (foto, label, judul, nomor, kartu, progress bar) digerakkan oleh satu state slide aktif.
 */
export function HeroTimedCards({
  slides,
  kecamatans,
  dateOptions,
  todayStr,
  initialFilters,
  searchFormKey,
  fallbackCounts,
  defaultHeroImageUrl,
}: HeroTimedCardsProps) {
  const reducedMotion = usePrefersReducedMotion();
  const totalSlides = slides.length;
  const carouselActive = totalSlides >= 3;

  const [activeIndex, setActiveIndex] = useState(0);
  const [shiftCount, setShiftCount] = useState(0);
  const [manualPaused, setManualPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusedInside, setIsFocusedInside] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(false);
  const [introActive, setIntroActive] = useState(false);
  const [introFinished, setIntroFinished] = useState(false);
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  const [heroContentOpacity, setHeroContentOpacity] = useState(1);
  const [manualAnnouncement, setManualAnnouncement] = useState('');
  const [progressRatio, setProgressRatio] = useState(0);

  const heroRef = useRef<HTMLElement | null>(null);
  const headerSentinelRef = useRef<HTMLDivElement | null>(null);
  const elapsedRef = useRef(0);
  const touchStartXRef = useRef<number | null>(null);

  // Animasi masuk sekali per sesi (DESIGN.md §9.3)
  useEffect(() => {
    if (reducedMotion) return;

    let alreadyPlayed = false;
    try {
      alreadyPlayed = window.sessionStorage.getItem(INTRO_STORAGE_KEY) === '1';
      if (!alreadyPlayed) {
        window.sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
      }
    } catch {
      alreadyPlayed = false;
    }

    if (alreadyPlayed) {
      const rafId = window.requestAnimationFrame(() => {
        setIntroActive(false);
        setIntroFinished(true);
      });
      return () => window.cancelAnimationFrame(rafId);
    }

    const rafId = window.requestAnimationFrame(() => {
      setIntroActive(true);
    });
    const timer = window.setTimeout(() => {
      setIntroFinished(true);
    }, 1150);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
    };
  }, [reducedMotion]);

  // Pantau visibilitas tab (Page Visibility API)
  useEffect(() => {
    function onVisibilityChange() {
      setIsTabHidden(document.visibilityState === 'hidden');
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  // Header transparan -> navy solid setelah melewati 80% tinggi hero (DESIGN.md §9.4)
  useEffect(() => {
    const sentinel = headerSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setScrolledPastHero(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      },
      { threshold: 0 },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  // Kembali dari halaman venue: scroll dipulihkan di fase layout, jadi header langsung dibuat
  // solid di fase yang sama (IntersectionObserver baru melapor setelah frame digambar).
  useLayoutEffect(() => {
    function onRestored() {
      const sentinel = headerSentinelRef.current;
      if (sentinel) setScrolledPastHero(sentinel.getBoundingClientRect().top < 0);
    }
    window.addEventListener(HOME_RESTORED_EVENT, onRestored);
    return () => window.removeEventListener(HOME_RESTORED_EVENT, onRestored);
  }, []);

  // Opacity konten hero turun sampai 0,4 saat di-scroll keluar layar (DESIGN.md §9.4)
  useEffect(() => {
    if (reducedMotion) return;
    const heroEl = heroRef.current;
    if (!heroEl || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const clamped = Math.max(0.4, Math.min(1, entry.intersectionRatio));
        setHeroContentOpacity(Number(clamped.toFixed(2)));
      },
      { threshold: [0.2, 0.4, 0.6, 0.8, 1] },
    );

    observer.observe(heroEl);
    return () => observer.disconnect();
  }, [reducedMotion]);

  // Preload foto slide berikutnya satu per satu (PRD §7.1)
  useEffect(() => {
    if (totalSlides <= 1) return;
    const nextSlide = slides[(activeIndex + 1) % totalSlides];
    if (!nextSlide) return;
    const img = new window.Image();
    img.src = nextSlide.imageHeroUrl;
  }, [activeIndex, slides, totalSlides]);

  const goToSlide = useCallback(
    (nextIndex: number, source: 'auto' | 'manual') => {
      if (totalSlides === 0) return;
      const wrapped = ((nextIndex % totalSlides) + totalSlides) % totalSlides;
      elapsedRef.current = 0;
      setProgressRatio(0);
      setActiveIndex(wrapped);
      setShiftCount((c) => c + 1);

      if (source === 'manual') {
        const target = slides[wrapped];
        if (target) {
          setManualAnnouncement(
            `Slide ${wrapped + 1} dari ${totalSlides}: ${target.nama}, ${target.label}`,
          );
        }
      }
    },
    [slides, totalSlides],
  );

  const effectivelyPaused =
    reducedMotion ||
    manualPaused ||
    isHovered ||
    isFocusedInside ||
    isTabHidden ||
    !introFinished ||
    !carouselActive;

  const isIntroPlaying = introActive && !reducedMotion;

  // Satu timer tunggal menggerakkan progress bar dan pergantian slide secara sinkron
  useEffect(() => {
    if (effectivelyPaused) return;

    let frameId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const delta = Math.min(now - lastTs, 100);
      lastTs = now;
      elapsedRef.current += delta;

      if (elapsedRef.current >= SLIDE_DURATION_MS) {
        elapsedRef.current = 0;
        setProgressRatio(0);
        setActiveIndex((prev) => (prev + 1) % totalSlides);
        setShiftCount((c) => c + 1);
      } else {
        setProgressRatio(elapsedRef.current / SLIDE_DURATION_MS);
      }

      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [effectivelyPaused, totalSlides]);

  const orderedUpcomingCards = useMemo(() => {
    if (totalSlides <= 1) return [];
    const list: Array<{ slide: HeroSlideItem; originalIndex: number }> = [];
    for (let offset = 1; offset < totalSlides; offset++) {
      const idx = (activeIndex + offset) % totalSlides;
      const item = slides[idx];
      if (item) {
        list.push({ slide: item, originalIndex: idx });
      }
    }
    return list;
  }, [activeIndex, slides, totalSlides]);

  function handleHeroFocusCapture() {
    setIsFocusedInside(true);
  }

  function handleHeroBlurCapture(e: FocusEvent<HTMLElement>) {
    const related = e.relatedTarget as Node | null;
    if (!related || !heroRef.current?.contains(related)) {
      setIsFocusedInside(false);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLElement>) {
    const targetTag = (e.target as HTMLElement | null)?.tagName;
    if (targetTag === 'INPUT' || targetTag === 'SELECT' || targetTag === 'TEXTAREA') {
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goToSlide(activeIndex + 1, 'manual');
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goToSlide(activeIndex - 1, 'manual');
    }
  }

  function handleTouchStart(e: TouchEvent<HTMLElement>) {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: TouchEvent<HTMLElement>) {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) < 40) return;
    if (delta < 0) {
      goToSlide(activeIndex + 1, 'manual');
    } else {
      goToSlide(activeIndex - 1, 'manual');
    }
  }

  const activeSlide = slides[activeIndex];
  const isPausedVisual = reducedMotion || manualPaused;

  return (
    <>
      <SiteHeader
        mode={scrolledPastHero ? 'solid' : 'transparent'}
        className={cn('fixed top-0 right-0 left-0 z-40', isIntroPlaying && 'lp-anim-intro-down')}
      />

      <section
        ref={heroRef}
        aria-roledescription={carouselActive ? 'carousel' : undefined}
        aria-label={
          carouselActive ? 'Venue tenis unggulan di Semarang' : 'Cari lapangan tenis di Semarang'
        }
        data-active-slide={activeIndex}
        data-paused={effectivelyPaused ? 'true' : 'false'}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocusCapture={handleHeroFocusCapture}
        onBlurCapture={handleHeroBlurCapture}
        onKeyDown={handleKeyDown}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="dark-surface bg-navy-900 text-surface relative flex min-h-[100svh] w-full flex-col justify-end overflow-x-clip lg:min-h-[max(100svh,640px)]"
      >
        {/* Sentinel pada 80% tinggi hero untuk transisi header transparan -> solid */}
        <div
          ref={headerSentinelRef}
          aria-hidden="true"
          className="pointer-events-none absolute top-[80%] left-0 h-px w-px"
        />

        {/* Progress bar tunggal di tepi paling atas hero (DESIGN.md §9.2) */}
        {carouselActive ? (
          <div
            aria-hidden="true"
            className="bg-surface/20 pointer-events-none absolute top-0 right-0 left-0 z-50 h-[3px]"
          >
            <div
              data-testid="hero-progress-bar"
              data-progress={progressRatio.toFixed(3)}
              style={{ transform: `scaleX(${progressRatio})` }}
              className="h-full w-full origin-left bg-sky-300"
            />
          </div>
        ) : null}

        {/* Foto latar crossfade */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {!carouselActive ? (
            defaultHeroImageUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={defaultHeroImageUrl}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <div
                aria-hidden="true"
                className="from-navy-900 via-navy-700 to-navy-900 absolute inset-0 bg-gradient-to-br"
              />
            )
          ) : null}
          {carouselActive &&
            slides.map((slide, index) => {
              const isActive = index === activeIndex;
              return (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  key={slide.id}
                  src={slide.imageHeroUrl}
                  alt={slide.imageHeroAlt}
                  fetchPriority={index === 0 ? 'high' : 'auto'}
                  loading={index === 0 ? 'eager' : 'lazy'}
                  aria-hidden={!isActive}
                  className={cn(
                    'absolute inset-0 h-full w-full object-cover',
                    !reducedMotion && 'duration-photo ease-out-expo transition-opacity',
                    isActive ? 'z-[1] opacity-100' : 'z-0 opacity-0',
                    index === 0 && introActive && !reducedMotion && 'lp-anim-intro-photo',
                  )}
                />
              );
            })}
          <div
            aria-hidden="true"
            className="from-navy-900/90 via-navy-900/50 to-navy-900/25 absolute inset-0 z-[2] bg-gradient-to-t"
          />
        </div>

        {/* Pengumuman pembaca layar hanya saat interaksi manual (PRD §7.5) */}
        <span className="sr-only" aria-live="polite">
          {manualAnnouncement}
        </span>

        {/* Konten utama hero */}
        <div
          style={!reducedMotion ? { opacity: heroContentOpacity } : undefined}
          className={cn(
            'lp-container relative z-10 flex flex-1 flex-col justify-end gap-5 pt-24 pb-6 sm:gap-6 sm:pb-8',
            !reducedMotion && 'duration-fast ease-out-expo transition-opacity',
          )}
        >
          {carouselActive && activeSlide ? (
            <div className="grid gap-5 lg:grid-cols-12 lg:items-end">
              {/* Kolom kiri: label, judul, deskripsi, tombol + nomor & panah */}
              <div className="min-w-0 lg:col-span-6">
                <div
                  key={`text-${activeSlide.id}-${shiftCount}`}
                  className={cn(!reducedMotion && shiftCount > 0 && 'lp-anim-slide-in')}
                >
                  <p
                    className={cn(
                      'text-muted-dark text-[13px] font-semibold tracking-[2px] uppercase sm:text-[14px]',
                      introActive && !reducedMotion && shiftCount === 0 && 'lp-anim-intro-label',
                    )}
                  >
                    {activeSlide.label}
                  </p>
                  <h1
                    className={cn(
                      'font-display text-surface mt-2 text-[36px] leading-[1.02] font-extrabold text-balance break-words sm:text-[48px] lg:text-[72px]',
                      introActive && !reducedMotion && shiftCount === 0 && 'lp-anim-intro-title',
                    )}
                  >
                    {activeSlide.nama}
                  </h1>
                  <p
                    className={cn(
                      'text-muted-dark mt-3 hidden max-w-xl text-[16px] sm:block',
                      introActive && !reducedMotion && shiftCount === 0 && 'lp-anim-intro-cta',
                    )}
                  >
                    {activeSlide.description}
                  </p>
                  {activeSlide.imageCredit ? (
                    <p className="text-muted-dark mt-2 text-[12px]">
                      Foto: {activeSlide.imageCredit}
                    </p>
                  ) : null}
                </div>

                <div
                  className={cn(
                    'mt-4 flex flex-wrap items-center gap-3 sm:mt-5 sm:gap-4',
                    introActive && !reducedMotion && shiftCount === 0 && 'lp-anim-intro-cta',
                  )}
                >
                  <Link
                    href={venueHref(activeSlide.slug)}
                    className={buttonVariants({ variant: 'primary', surface: 'dark' })}
                  >
                    Lihat jadwal
                  </Link>

                  <div className="flex items-center gap-2">
                    <span
                      data-testid="hero-slide-counter"
                      className="font-display text-surface mr-1 text-[15px] font-bold"
                    >
                      <span className="text-[22px]">
                        {String(activeIndex + 1).padStart(2, '0')}
                      </span>{' '}
                      <span className="text-muted-dark font-normal">
                        / {String(totalSlides).padStart(2, '0')}
                      </span>
                    </span>

                    <button
                      type="button"
                      onClick={() => goToSlide(activeIndex - 1, 'manual')}
                      aria-label="Slide sebelumnya"
                      className="border-surface/40 bg-navy-900/40 text-surface duration-fast hover:bg-navy-700 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border transition-colors"
                    >
                      <ChevronLeftIcon className="h-5 w-5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => goToSlide(activeIndex + 1, 'manual')}
                      aria-label="Slide berikutnya"
                      className="border-surface/40 bg-navy-900/40 text-surface duration-fast hover:bg-navy-700 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border transition-colors"
                    >
                      <ChevronRightIcon className="h-5 w-5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setManualPaused((p) => !p)}
                      aria-pressed={isPausedVisual}
                      aria-label={isPausedVisual ? 'Putar slide otomatis' : 'Jeda putar otomatis'}
                      className="border-surface/40 bg-navy-900/40 text-surface duration-fast hover:bg-navy-700 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border transition-colors"
                    >
                      {isPausedVisual ? (
                        <PlayIcon className="h-4 w-4" />
                      ) : (
                        <PauseIcon className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Kolom kanan: deretan kartu berikutnya (terpotong di tepi kanan pada desktop/tablet; strip menyamping di HP) */}
              {orderedUpcomingCards.length > 0 ? (
                <div className="min-w-0 lg:col-span-6">
                  <div className="overflow-x-auto pb-1 sm:overflow-hidden sm:pb-0">
                    <div
                      key={`cards-${shiftCount}`}
                      className={cn(
                        'flex gap-3 sm:gap-4',
                        !reducedMotion && shiftCount > 0 && 'lp-anim-card-shift',
                      )}
                    >
                      {orderedUpcomingCards.map(({ slide, originalIndex }, cardOrder) => (
                        <button
                          key={slide.id}
                          type="button"
                          onClick={() => goToSlide(originalIndex, 'manual')}
                          aria-label={`Pilih slide ${slide.nama} (${slide.kecamatan})`}
                          style={
                            introActive && !reducedMotion && shiftCount === 0
                              ? { animationDelay: `${550 + cardOrder * 80}ms` }
                              : undefined
                          }
                          className={cn(
                            'group rounded-card-sm border-surface/25 bg-navy-700 duration-fast ease-out-expo relative h-[96px] w-[144px] shrink-0 cursor-pointer overflow-hidden border text-left transition-transform hover:-translate-y-1 sm:h-[200px] sm:w-[144px] lg:h-[260px] lg:w-[180px]',
                            introActive &&
                              !reducedMotion &&
                              shiftCount === 0 &&
                              'lp-anim-intro-card',
                          )}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={slide.imageHeroUrl}
                            alt={slide.imageHeroAlt}
                            className="h-full w-full object-cover"
                          />
                          <div
                            aria-hidden="true"
                            className="from-navy-900/90 via-navy-900/30 absolute inset-0 bg-gradient-to-t to-transparent"
                          />
                          <div className="absolute inset-x-2.5 bottom-2.5">
                            <p className="font-display text-surface line-clamp-2 text-[13px] leading-[1.15] font-bold sm:text-[15px]">
                              {slide.nama}
                            </p>
                            <p className="text-muted-dark mt-0.5 truncate text-[11px] font-medium sm:text-[12px]">
                              {slide.kecamatan}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="grid gap-5 lg:grid-cols-12 lg:items-end">
              <div className="min-w-0 lg:col-span-8">
                <p className="text-muted-dark text-[13px] font-semibold tracking-[2px] uppercase sm:text-[14px]">
                  SEMARANG
                </p>
                <h1 className="font-display text-surface mt-2 text-[36px] leading-none font-extrabold sm:text-[48px] lg:text-[68px]">
                  Cari &amp; booking lapangan tenis di Semarang
                </h1>
                <p className="text-muted-dark mt-3 max-w-xl text-[16px]">
                  {fallbackCounts.venueCount} venue tenis di {fallbackCounts.kecamatanCount}{' '}
                  kecamatan
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <a
                    href="#daftar-venue"
                    className={buttonVariants({ variant: 'primary', surface: 'dark' })}
                  >
                    Lihat semua venue
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Form cari menempel di bawah hero dan tidak ikut beranimasi saat slide berganti */}
          <div className={cn(introActive && !reducedMotion && 'lp-anim-intro-search')}>
            <HeroSearchForm
              key={searchFormKey}
              kecamatans={kecamatans}
              dateOptions={dateOptions}
              todayStr={todayStr}
              initialFilters={initialFilters}
            />
          </div>
        </div>
      </section>
    </>
  );
}
