import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findVenue, getDemoState, resetDemoState, updateDemoState } from '@/lib/store';
import { BookingError } from '@/lib/store/booking';
import { DemoError, errorMessage, StorageFullError } from '@/lib/store/errors';
import { addVenuePhoto, dataUrlByteSize, MAX_PHOTO_BYTES, MitraError } from '@/lib/store/mitra';
import { readKey, writeKey } from '@/lib/store/storage';

const MITRA = 'u-mitra-1';
const VENUE = 'onosant-tennis-court';

/** Data URL JPEG palsu dengan ukuran berkas tepat `bytes` byte. */
function fakeJpeg(bytes: number): string {
  return `data:image/jpeg;base64,${Buffer.alloc(bytes, 7).toString('base64')}`;
}

function failNextWrites(name = 'QuotaExceededError') {
  return vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Kuota habis', name);
  });
}

describe('penyimpanan localStorage', () => {
  beforeEach(() => {
    resetDemoState();
    // Pastikan localStorage sudah dideteksi (probe) sebelum setItem dipalsukan.
    readKey('probe-awal', null);
  });
  afterEach(() => vi.restoreAllMocks());

  it('writeKey mengembalikan ok saat berhasil', () => {
    expect(writeKey('uji', { a: 1 })).toEqual({ ok: true });
    expect(readKey('uji', null)).toEqual({ a: 1 });
  });

  it('writeKey mengembalikan status gagal saat kuota penuh dan nilai lama tetap utuh', () => {
    writeKey('uji', 'lama');
    failNextWrites();
    expect(writeKey('uji', 'baru')).toEqual({ ok: false, reason: 'quota' });
    vi.restoreAllMocks();
    expect(readKey('uji', null)).toBe('lama');
  });

  it('writeKey membedakan penolakan selain kuota', () => {
    failNextWrites('SecurityError');
    expect(writeKey('uji', 1)).toEqual({ ok: false, reason: 'blocked' });
  });

  it('updateDemoState melempar StorageFullError dan state tidak berubah', () => {
    const before = getDemoState();
    failNextWrites();
    expect(() => updateDemoState('blocks', (prev) => [...prev])).toThrow(StorageFullError);
    expect(getDemoState()).toBe(before);
  });
});

describe('batas ukuran foto venue', () => {
  beforeEach(() => resetDemoState());
  afterEach(() => vi.restoreAllMocks());

  it('dataUrlByteSize menghitung ukuran berkas asli dari base64', () => {
    expect(dataUrlByteSize(fakeJpeg(1))).toBe(1);
    expect(dataUrlByteSize(fakeJpeg(2))).toBe(2);
    expect(dataUrlByteSize(fakeJpeg(3))).toBe(3);
    expect(dataUrlByteSize(fakeJpeg(1000))).toBe(1000);
    expect(dataUrlByteSize('data:text/plain;base64,aGFp')).toBeNull();
    expect(dataUrlByteSize('bukan data url')).toBeNull();
  });

  it('menerima foto tepat di batas dan menolak yang lebih besar', () => {
    const photosBefore = findVenue(getDemoState(), VENUE)!.photos.length;
    addVenuePhoto(MITRA, VENUE, {
      kategori: 'lapangan',
      alt: 'Pas',
      dataUrl: fakeJpeg(MAX_PHOTO_BYTES),
    });
    expect(findVenue(getDemoState(), VENUE)!.photos).toHaveLength(photosBefore + 1);

    expect(() =>
      addVenuePhoto(MITRA, VENUE, {
        kategori: 'lapangan',
        alt: 'Kebesaran',
        dataUrl: fakeJpeg(MAX_PHOTO_BYTES + 1),
      }),
    ).toThrow(/batasnya 300 KB/);
    expect(findVenue(getDemoState(), VENUE)!.photos).toHaveLength(photosBefore + 1);
  });

  it('menolak data yang bukan gambar', () => {
    expect(() =>
      addVenuePhoto(MITRA, VENUE, {
        kategori: 'lapangan',
        alt: '',
        dataUrl: 'data:text/plain;base64,aGFp',
      }),
    ).toThrow(MitraError);
  });

  it('upload foto saat penyimpanan penuh melempar StorageFullError, foto tidak bertambah', () => {
    const photosBefore = findVenue(getDemoState(), VENUE)!.photos.length;
    failNextWrites();
    let caught: unknown;
    try {
      addVenuePhoto(MITRA, VENUE, { kategori: 'lapangan', alt: '', dataUrl: fakeJpeg(10_000) });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(StorageFullError);
    expect(errorMessage(caught, 'x')).toMatch(/Penyimpanan browser penuh/);
    expect(findVenue(getDemoState(), VENUE)!.photos).toHaveLength(photosBefore);
  });
});

describe('errorMessage', () => {
  it('memakai pesan error domain dan fallback untuk error lain', () => {
    expect(errorMessage(new BookingError('Slot sudah terisi.'), 'x')).toBe('Slot sudah terisi.');
    expect(new MitraError('a')).toBeInstanceOf(DemoError);
    expect(errorMessage(new TypeError('internal'), 'Gagal.')).toBe('Gagal.');
    expect(errorMessage('teks', 'Gagal.')).toBe('Gagal.');
  });
});
