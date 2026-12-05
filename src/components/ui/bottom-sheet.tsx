'use client';

import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { CloseIcon } from '@/components/ui/icons';
import { cn } from '@/lib/format';

/** Jarak tarik ke bawah (px) yang dianggap "swipe untuk menutup". */
const SWIPE_CLOSE_PX = 80;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Bagian bawah yang selalu terlihat (tombol aksi). */
  footer?: ReactNode;
  className?: string;
}

/**
 * Modal dari bawah untuk HP. Bisa ditutup dengan swipe ke bawah (pegangan/judul), tombol X,
 * Escape, atau ketuk latar. Fokus terkunci di dalam selama terbuka dan dikembalikan ke tombol
 * pembuka setelah ditutup. Selalu terpasang di DOM (`inert` saat tertutup) supaya animasi masuk
 * dan keluar cukup dengan transisi CSS `transform`/`opacity`.
 */
export function BottomSheet({
  open,
  onClose,
  title,
  children,
  footer,
  className,
}: BottomSheetProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const dragRef = useRef<{ startY: number; dy: number } | null>(null);

  // Fokus masuk saat dibuka, kembali ke pemicu saat ditutup; kunci scroll halaman.
  useEffect(() => {
    if (!open) return;
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      returnFocusRef.current?.focus();
    };
  }, [open]);

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab' || !panelRef.current) return;
    const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) return;
    const first = items[0]!;
    const last = items[items.length - 1]!;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function setDragOffset(dy: number | null) {
    const panel = panelRef.current;
    if (!panel) return;
    panel.style.transform = dy === null ? '' : `translateY(${dy}px)`;
    panel.style.transition = dy === null ? '' : 'none';
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('button')) return;
    dragRef.current = { startY: e.clientY, dy: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return;
    const dy = Math.max(0, e.clientY - dragRef.current.startY);
    dragRef.current.dy = dy;
    setDragOffset(dy);
  }

  function onPointerEnd() {
    const drag = dragRef.current;
    dragRef.current = null;
    setDragOffset(null);
    if (drag && drag.dy > SWIPE_CLOSE_PX) onClose();
  }

  // Portal ke <body> supaya position: fixed tidak terikat leluhur yang punya transform.
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div
      className={cn('fixed inset-0 z-50 md:hidden', !open && 'pointer-events-none')}
      inert={!open}
      aria-hidden={!open}
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className={cn(
          'bg-navy-900/50 duration-fast ease-out-expo absolute inset-0 transition-opacity',
          open ? 'opacity-100' : 'opacity-0',
        )}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={handleKeyDown}
        className={cn(
          'bg-surface rounded-t-card-lg ease-out-expo absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col shadow-[var(--shadow-header)] transition-transform duration-300',
          open ? 'translate-y-0' : 'translate-y-full',
          className,
        )}
      >
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          className="border-border shrink-0 cursor-grab touch-none border-b px-4 pt-2 pb-2"
        >
          <div aria-hidden="true" className="bg-border-strong mx-auto h-1.5 w-10 rounded-full" />
          <div className="mt-1 flex items-center justify-between gap-3">
            <h2 id={titleId} className="font-display text-ink text-[18px] font-bold">
              {title}
            </h2>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label={`Tutup ${title.toLowerCase()}`}
              className="rounded-control text-ink hover:bg-bg -mr-2 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
          {children}
        </div>

        {footer ? (
          <div className="border-border shrink-0 border-t px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
