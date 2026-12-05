'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon } from '@/components/ui/icons';
import { formatPhotoCategoryLabel } from '@/lib/pricing';
import type { VenueDetailData } from '@/lib/venues';

export interface VenueGalleryProps {
  venueName: string;
  photos: VenueDetailData['photos'];
}

/**
 * Galeri foto venue sesuai DESIGN.md bagian 5 (grid 2fr / 1fr / 1fr, 2 baris 150 px)
 * lengkap dengan label kategori dan modal lihat semua foto yang aksesibel.
 */
export function VenueGallery({ venueName, photos }: VenueGalleryProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const visiblePhotos = photos.slice(0, 5);
  const totalCount = photos.length;

  useEffect(() => {
    if (!modalOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setModalOpen(false);
      } else if (e.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev + 1) % totalCount);
      } else if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) => (prev - 1 + totalCount) % totalCount);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, totalCount]);

  if (photos.length === 0) return null;

  function openModalAt(index: number) {
    setActiveIndex(index);
    setModalOpen(true);
  }

  const currentPhoto = photos[activeIndex] ?? photos[0]!;

  return (
    <>
      <div className="relative grid grid-cols-2 gap-2.5 md:grid-cols-[2fr_1fr_1fr] md:grid-rows-[150px_150px]">
        {visiblePhotos.map((photo, index) => {
          const isPrimary = index === 0;
          return (
            <button
              key={photo.id}
              type="button"
              onClick={() => openModalAt(index)}
              aria-label={`Lihat foto ${index + 1} dari ${totalCount}: ${photo.alt}`}
              style={{ animationDelay: `${index * 60}ms` }}
              className={
                isPrimary
                  ? 'group lp-anim-page-enter rounded-card-sm border-border bg-navy-900 relative col-span-2 h-[220px] cursor-pointer overflow-hidden border text-left md:col-span-1 md:row-span-2 md:h-full'
                  : 'group lp-anim-page-enter rounded-card-sm border-border bg-navy-900 relative h-[130px] cursor-pointer overflow-hidden border text-left md:h-full'
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.url}
                alt={photo.alt}
                className="duration-base ease-out-expo h-full w-full object-cover transition-transform group-hover:scale-[1.03]"
              />
              <span className="rounded-pill bg-navy-900/80 text-surface absolute bottom-2.5 left-2.5 px-2.5 py-1 text-[11px] font-semibold">
                {formatPhotoCategoryLabel(photo.kategori)}
              </span>
            </button>
          );
        })}

        <div className="pointer-events-none absolute right-3 bottom-3 z-10">
          <Button
            type="button"
            variant="secondary"
            onClick={() => openModalAt(0)}
            className="pointer-events-auto shadow-[var(--shadow-card)]"
          >
            Lihat {totalCount} foto
          </Button>
        </div>
      </div>

      {modalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Galeri foto ${venueName}`}
          className="dark-surface bg-navy-900/95 text-surface fixed inset-0 z-50 flex flex-col justify-between p-4 sm:p-6"
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-display text-surface text-[18px] font-bold">{venueName}</p>
              <p className="text-muted-dark text-[13px]">
                Foto {activeIndex + 1} dari {totalCount} ·{' '}
                {formatPhotoCategoryLabel(currentPhoto.kategori)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              aria-label="Tutup galeri foto"
              className="rounded-control border-muted-dark/40 text-surface hover:bg-navy-700 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>

          <div className="relative mx-auto flex w-full max-w-4xl flex-1 items-center justify-center py-4">
            <div className="rounded-card border-navy-600 bg-navy-700 relative aspect-video w-full overflow-hidden border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={currentPhoto.url}
                alt={currentPhoto.alt}
                className="h-full w-full object-contain"
              />
            </div>
          </div>

          <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3">
            <p className="text-muted-dark text-[14px]">{currentPhoto.alt}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveIndex((prev) => (prev - 1 + totalCount) % totalCount)}
                aria-label="Foto sebelumnya"
                className="rounded-control border-muted-dark/40 text-surface hover:bg-navy-700 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border"
              >
                <ChevronLeftIcon className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveIndex((prev) => (prev + 1) % totalCount)}
                aria-label="Foto berikutnya"
                className="rounded-control border-muted-dark/40 text-surface hover:bg-navy-700 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border"
              >
                <ChevronRightIcon className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
