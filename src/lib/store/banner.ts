/**
 * Status banner "Prototipe tugas". Disimpan dengan awalan `lptennis:` supaya ikut terhapus saat
 * data demo direset.
 */
import { STORAGE_PREFIX, writeKey } from './storage';

const BANNER_KEY = 'banner-prototipe-ditutup';
const BANNER_ATTR = 'data-proto-banner';

export function dismissPrototypeBanner(): void {
  writeKey(BANNER_KEY, true);
  document.documentElement.setAttribute(BANNER_ATTR, 'hidden');
}

/** Dijalankan di <head> sebelum halaman tampil. */
export const PROTOTYPE_BANNER_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(
  STORAGE_PREFIX + BANNER_KEY,
)}))document.documentElement.setAttribute(${JSON.stringify(BANNER_ATTR)},'hidden')}catch(e){}`;
