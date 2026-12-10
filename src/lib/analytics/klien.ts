import { getWibTodayString } from '@/lib/timezone';

/**
 * Pencatatan kunjungan dari browser (PRD-ADMIN §5). Semua fungsi aman dipanggil saat render
 * server: bila `window` belum ada, tidak terjadi apa-apa. Event hanya dikirim bila pengunjung
 * sudah memilih "Setuju" di banner.
 */

export type PilihanAnalitik = 'setuju' | 'tolak';

export type NamaEventKlien =
  | 'page_view'
  | 'search'
  | 'filter_apply'
  | 'venue_view'
  | 'slot_select'
  | 'checkout_start';

export interface DataEvent {
  path?: string;
  venueId?: string;
  properti?: Record<string, string | number | boolean | null>;
}

const KUNCI_PILIHAN = 'lp_analitik_pilihan';
const KUNCI_VISITOR = 'lp_analitik_visitor';
const KUNCI_SESI = 'lp_analitik_sesi';

const UMUR_VISITOR_DETIK = 60 * 60 * 24 * 365; // 12 bulan
const BATAS_SESI_MS = 30 * 60 * 1000;
const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface SesiAnalitik {
  id: string;
  terakhir: number;
  tanggal: string;
  referrer: string;
  utm: {
    source: string | null;
    medium: string | null;
    campaign: string | null;
  };
}

function bacaPenyimpanan(kunci: string): string | null {
  try {
    return window.localStorage.getItem(kunci);
  } catch {
    return null;
  }
}

function tulisPenyimpanan(kunci: string, nilai: string): void {
  try {
    window.localStorage.setItem(kunci, nilai);
  } catch {
    // Mode privat/kuota penuh: pencatatan tetap berjalan tanpa memori lokal.
  }
}

function bacaCookie(nama: string): string | null {
  if (typeof document === 'undefined') return null;
  const awal = `${nama}=`;
  for (const baris of document.cookie.split('; ')) {
    if (baris.startsWith(awal)) {
      try {
        return decodeURIComponent(baris.slice(awal.length));
      } catch {
        return baris.slice(awal.length);
      }
    }
  }
  return null;
}

function tulisCookie(nama: string, nilai: string, umurDetik: number): void {
  const aman = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${nama}=${encodeURIComponent(nilai)}; Max-Age=${umurDetik}; Path=/; SameSite=Lax${aman}`;
}

function buatUuid(): string {
  const acak = globalThis.crypto?.randomUUID?.();
  if (acak && POLA_UUID.test(acak)) return acak;
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (huruf) => {
    const nilai = Math.floor(Math.random() * 16);
    return (huruf === 'x' ? nilai : (nilai & 0x3) | 0x8).toString(16);
  });
}

export function bacaPilihan(): PilihanAnalitik | null {
  if (typeof window === 'undefined') return null;
  const nilai = bacaPenyimpanan(KUNCI_PILIHAN);
  return nilai === 'setuju' || nilai === 'tolak' ? nilai : null;
}

function hapusId(): void {
  tulisCookie(KUNCI_VISITOR, '', 0);
  try {
    window.localStorage.removeItem(KUNCI_VISITOR);
    window.localStorage.removeItem(KUNCI_SESI);
  } catch {
    // abaikan
  }
}

const EVENT_PILIHAN = 'lp-analitik-pilihan';

export function simpanPilihan(pilihan: PilihanAnalitik): void {
  if (typeof window === 'undefined') return;
  tulisPenyimpanan(KUNCI_PILIHAN, pilihan);
  if (pilihan === 'tolak') hapusId();
  window.dispatchEvent(new Event(EVENT_PILIHAN));
}

/** Untuk `useSyncExternalStore`: berubah saat pilihan disimpan di tab ini atau tab lain. */
export function langgananPilihan(onUbah: () => void): () => void {
  window.addEventListener(EVENT_PILIHAN, onUbah);
  window.addEventListener('storage', onUbah);
  return () => {
    window.removeEventListener(EVENT_PILIHAN, onUbah);
    window.removeEventListener('storage', onUbah);
  };
}

function visitorSekarang(): string {
  let id = bacaCookie(KUNCI_VISITOR) ?? bacaPenyimpanan(KUNCI_VISITOR);
  if (!id || !POLA_UUID.test(id)) id = buatUuid();
  tulisCookie(KUNCI_VISITOR, id, UMUR_VISITOR_DETIK);
  tulisPenyimpanan(KUNCI_VISITOR, id);
  return id;
}

function sesiSekarang(): SesiAnalitik {
  const sekarang = Date.now();
  const hariIni = getWibTodayString(new Date(sekarang));
  let sesi: SesiAnalitik | null = null;
  try {
    sesi = JSON.parse(bacaPenyimpanan(KUNCI_SESI) ?? 'null') as SesiAnalitik | null;
  } catch {
    sesi = null;
  }

  if (
    !sesi ||
    !sesi.id ||
    !POLA_UUID.test(sesi.id) ||
    sekarang - sesi.terakhir > BATAS_SESI_MS ||
    sesi.tanggal !== hariIni
  ) {
    const url = new URL(window.location.href);
    sesi = {
      id: buatUuid(),
      terakhir: sekarang,
      tanggal: hariIni,
      referrer: document.referrer || '',
      utm: {
        source: url.searchParams.get('utm_source'),
        medium: url.searchParams.get('utm_medium'),
        campaign: url.searchParams.get('utm_campaign'),
      },
    };
  } else {
    sesi.terakhir = sekarang;
  }

  tulisPenyimpanan(KUNCI_SESI, JSON.stringify(sesi));
  return sesi;
}

/**
 * ID anonim untuk booking dan event. `null` bila pengunjung menolak atau belum memilih, sehingga
 * booking tidak pernah menautkan pengunjung ke data pribadi tanpa persetujuan.
 */
export function idAnalitik(): { visitorId: string; sessionId: string } | null {
  if (typeof window === 'undefined' || bacaPilihan() !== 'setuju') return null;
  const sesi = sesiSekarang();
  return { visitorId: visitorSekarang(), sessionId: sesi.id };
}

function kirimEvent(nama: NamaEventKlien, data: DataEvent = {}): void {
  if (typeof window === 'undefined' || bacaPilihan() !== 'setuju') return;

  const sesi = sesiSekarang();
  const muatan = {
    nama_event: nama,
    path: data.path ?? window.location.pathname,
    visitor_id: visitorSekarang(),
    session_id: sesi.id,
    venue_id: data.venueId,
    properti: data.properti,
    referrer: sesi.referrer || undefined,
    utm_source: sesi.utm.source ?? undefined,
    utm_medium: sesi.utm.medium ?? undefined,
    utm_campaign: sesi.utm.campaign ?? undefined,
  };

  void fetch('/api/track', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(muatan),
    keepalive: true,
    credentials: 'same-origin',
  }).catch(() => {
    // Statistik tidak boleh mengganggu halaman.
  });
}

/** Kirim event tambahan (search, filter, venue_view, slot_select, checkout_start). */
export function track(nama: NamaEventKlien, data: DataEvent = {}): void {
  kirimEvent(nama, data);
}

let halamanTerakhir: { path: string; waktu: number } | null = null;

/** `page_view` dengan dedupe singkat supaya efek ganda React tidak mencatat dua kali. */
export function trackHalaman(path: string): void {
  const sekarang = Date.now();
  if (halamanTerakhir?.path === path && sekarang - halamanTerakhir.waktu < 1000) return;
  halamanTerakhir = { path, waktu: sekarang };
  kirimEvent('page_view', { path });
}
