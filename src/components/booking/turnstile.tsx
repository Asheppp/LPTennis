'use client';

import { useEffect, useRef } from 'react';

/**
 * Cloudflare Turnstile (CAPTCHA ringan, PRD 1.2). Site key dari NEXT_PUBLIC_TURNSTILE_SITE_KEY;
 * bila kosong dipakai kunci uji resmi Cloudflare yang selalu lolos (lihat README).
 */
export const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || '1x00000000000000000000AA';

const SKRIP = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

interface TurnstileApi {
  render: (el: HTMLElement, opsi: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let muatSkrip: Promise<TurnstileApi> | null = null;

function muatTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!muatSkrip) {
    muatSkrip = new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = SKRIP;
      el.async = true;
      el.defer = true;
      el.onload = () =>
        window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile'));
      el.onerror = () => {
        muatSkrip = null;
        reject(new Error('turnstile'));
      };
      document.head.appendChild(el);
    });
  }
  return muatSkrip;
}

export function Turnstile({
  onToken,
  resetKey,
  onGagalMuat,
}: {
  onToken: (token: string | null) => void;
  /** Ganti nilai ini untuk meminta token baru (token Turnstile hanya berlaku sekali). */
  resetKey: number;
  onGagalMuat?: () => void;
}) {
  const wadah = useRef<HTMLDivElement | null>(null);
  const widgetId = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  const onGagalRef = useRef(onGagalMuat);
  useEffect(() => {
    onTokenRef.current = onToken;
    onGagalRef.current = onGagalMuat;
  });

  useEffect(() => {
    let batal = false;
    muatTurnstile()
      .then((api) => {
        if (batal || !wadah.current) return;
        widgetId.current = api.render(wadah.current, {
          sitekey: TURNSTILE_SITE_KEY,
          language: 'id',
          callback: (token: string) => onTokenRef.current(token),
          'expired-callback': () => onTokenRef.current(null),
          'error-callback': () => onTokenRef.current(null),
        });
      })
      .catch(() => onGagalRef.current?.());
    return () => {
      batal = true;
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    };
  }, []);

  useEffect(() => {
    if (resetKey > 0 && widgetId.current && window.turnstile) {
      onTokenRef.current(null);
      window.turnstile.reset(widgetId.current);
    }
  }, [resetKey]);

  return <div ref={wadah} className="min-h-[65px]" data-testid="turnstile" />;
}
