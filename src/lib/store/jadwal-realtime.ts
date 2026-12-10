'use client';

import { useCallback, useEffect, useRef } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { addDaysToWibDateString, getWibTodayString } from '@/lib/timezone';
import { gantiSlotTerisi, isKatalogSupabase, type SlotTerisiRecord } from './katalog';
import { segarkanDemoState } from './state';

const POLLING_MS = 30_000;
const BATAS_LANGGANAN_MS = 8_000;
const JEDA_SINYAL_MS = 400;

/** Ambil ulang jam terisi 7 hari ke depan untuk lapangan venue ini, lalu segarkan tampilan. */
async function ambilUlang(courtIds: string[]): Promise<void> {
  if (courtIds.length === 0) return;
  const today = getWibTodayString(new Date());
  const { data, error } = await getSupabaseBrowserClient()
    .from('slot_availability')
    .select('court_id, tanggal, jam, status')
    .in('court_id', courtIds)
    .gte('tanggal', today)
    .lte('tanggal', addDaysToWibDateString(today, 6));
  if (error || !data) return;
  const slot: SlotTerisiRecord[] = data
    .filter((s) => s.court_id && s.tanggal && s.jam !== null && s.status)
    .map((s) => ({
      courtId: s.court_id!,
      tanggal: s.tanggal!,
      jam: s.jam!,
      status: s.status as SlotTerisiRecord['status'],
    }));
  gantiSlotTerisi(courtIds, slot);
  segarkanDemoState();
}

/**
 * Menjaga grid jam halaman venue tetap terbaru (PRD §6 Real-time): ambil ulang saat dibuka,
 * saat ada sinyal Realtime `jadwal:{venueId}` (dikirim trigger database), saat tab kembali aktif,
 * dan polling 30 detik bila Realtime tidak tersambung. Mengembalikan fungsi untuk menyegarkan
 * manual (mis. setelah JAM_SUDAH_DIAMBIL).
 */
export function useJadwalRealtime(venueId: string, courtIds: string[]): () => Promise<void> {
  const kunciLapangan = courtIds.join(',');
  const lapanganRef = useRef(courtIds);
  useEffect(() => {
    lapanganRef.current = courtIds;
  });

  const segarkan = useCallback(() => ambilUlang(lapanganRef.current), []);

  useEffect(() => {
    if (!isKatalogSupabase() || !kunciLapangan) return;
    let berhenti = false;
    let jeda: ReturnType<typeof setTimeout> | null = null;
    let polling: ReturnType<typeof setInterval> | null = null;

    const mulaiPolling = () => {
      if (!polling) polling = setInterval(() => void segarkan(), POLLING_MS);
    };
    const saatSinyal = () => {
      if (jeda) clearTimeout(jeda);
      jeda = setTimeout(() => void segarkan(), JEDA_SINYAL_MS);
    };
    const saatTerlihat = () => {
      if (document.visibilityState === 'visible') void segarkan();
    };

    void segarkan();
    document.addEventListener('visibilitychange', saatTerlihat);

    const client = getSupabaseBrowserClient();
    const channel = client
      .channel(`jadwal:${venueId}`)
      .on('broadcast', { event: 'jadwal_berubah' }, saatSinyal)
      .subscribe((status) => {
        if (berhenti) return;
        if (status === 'SUBSCRIBED') {
          if (polling) clearInterval(polling);
          polling = null;
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          mulaiPolling();
        }
      });
    // Bila belum tersambung dalam beberapa detik, polling sebagai cadangan.
    const cadangan = setTimeout(() => {
      if (channel.state !== 'joined') mulaiPolling();
    }, BATAS_LANGGANAN_MS);

    return () => {
      berhenti = true;
      clearTimeout(cadangan);
      if (jeda) clearTimeout(jeda);
      if (polling) clearInterval(polling);
      document.removeEventListener('visibilitychange', saatTerlihat);
      void client.removeChannel(channel);
    };
  }, [venueId, kunciLapangan, segarkan]);

  return segarkan;
}
