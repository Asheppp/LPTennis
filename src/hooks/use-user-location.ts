'use client';

import { useCallback, useEffect, useState } from 'react';
import { SEMARANG_CENTER } from '@/lib/geo';

export type LocationSource = 'default' | 'gps' | 'denied' | 'unsupported';

export interface UserLocationState {
  lat: number;
  lng: number;
  source: LocationSource;
  loading: boolean;
  requestLocation: () => void;
}

/**
 * Hook lokasi pengguna menggunakan Geolocation API dengan fallback ke Simpang Lima Semarang.
 */
export function useUserLocation(autoAttempt: boolean = false): UserLocationState {
  const [lat, setLat] = useState<number>(SEMARANG_CENTER.lat);
  const [lng, setLng] = useState<number>(SEMARANG_CENTER.lng);
  const [source, setSource] = useState<LocationSource>('default');
  const [loading, setLoading] = useState<boolean>(false);

  const requestLocation = useCallback(() => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      setSource('unsupported');
      return;
    }

    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude);
        setLng(pos.coords.longitude);
        setSource('gps');
        setLoading(false);
      },
      () => {
        setLat(SEMARANG_CENTER.lat);
        setLng(SEMARANG_CENTER.lng);
        setSource('denied');
        setLoading(false);
      },
      {
        enableHighAccuracy: false,
        timeout: 6000,
        maximumAge: 300_000,
      },
    );
  }, []);

  useEffect(() => {
    if (!autoAttempt) return;
    if (typeof navigator !== 'undefined' && 'permissions' in navigator) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((result) => {
          if (result.state === 'granted') {
            requestLocation();
          }
        })
        .catch(() => {
          // Abaikan jika browser tidak mendukung permissions API untuk geolocation
        });
    }
  }, [autoAttempt, requestLocation]);

  return { lat, lng, source, loading, requestLocation };
}

