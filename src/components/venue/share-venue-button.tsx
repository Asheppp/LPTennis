'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ShareIcon } from '@/components/ui/icons';

export function ShareVenueButton({ venueName }: { venueName: string }) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    if (typeof window === 'undefined') return;
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${venueName} — LP Tennis`, url });
        return;
      } catch {
        // Fallback ke salin tautan jika share dibatalkan
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Button type="button" variant="secondary" onClick={handleShare}>
      <ShareIcon className="h-4 w-4" />
      {copied ? 'Tautan disalin' : 'Bagikan'}
    </Button>
  );
}

