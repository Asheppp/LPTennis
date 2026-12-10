import { DAFTAR_FASILITAS } from '@/lib/fasilitas';
import type { FacilityRecord } from '@/lib/store/types';

export const FACILITIES: FacilityRecord[] = DAFTAR_FASILITAS.map((f) => ({ ...f }));
