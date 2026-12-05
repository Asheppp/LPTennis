export const SEMARANG_CENTER = {
  lat: -6.9903,
  lng: 110.4229,
  label: 'Simpang Lima, Semarang',
} as const;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Menghitung jarak garis lurus antara dua koordinat (km) menggunakan rumus Haversine.
 */
export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const earthRadiusKm = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

/**
 * Memformat jarak dalam km dengan koma Indonesia, contoh: `3,2 km`.
 */
export function formatDistanceKm(km: number): string {
  return `${km.toFixed(1).replace('.', ',')} km`;
}

/**
 * Perkiraan waktu tempuh dalam kota Semarang (motor ~28 km/jam, mobil ~20 km/jam).
 */
export function estimateTravelMinutes(km: number): { motorMin: number; carMin: number } {
  const motorMin = Math.max(3, Math.round((km / 28) * 60));
  const carMin = Math.max(5, Math.round((km / 20) * 60));
  return { motorMin, carMin };
}
