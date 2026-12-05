import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { PhotoCategory } from '@prisma/client';
import { NextResponse } from 'next/server';
import { handleMitraApiError, requireRole } from '@/lib/api-auth';
import { addVenuePhotoRecord, deleteVenuePhotoRecord, MitraError } from '@/lib/mitra';

const ALLOWED_EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
};

const VALID_CATEGORIES = new Set(['lapangan', 'parkir', 'ruang_ganti', 'lainnya']);

export async function POST(request: Request) {
  try {
    const user = await requireRole('mitra');
    const contentType = request.headers.get('content-type') ?? '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const venueId = String(formData.get('venueId') ?? '');
      const alt = String(formData.get('alt') ?? '').trim();
      const kategoriRaw = String(formData.get('kategori') ?? 'lapangan');
      const file = formData.get('file');

      if (!venueId || !alt) {
        throw new MitraError(400, 'Venue dan teks alt foto wajib diisi.');
      }
      if (!VALID_CATEGORIES.has(kategoriRaw)) {
        throw new MitraError(400, 'Kategori foto tidak valid.');
      }
      if (!(file instanceof File) || file.size === 0) {
        throw new MitraError(400, 'File foto wajib dipilih.');
      }
      if (file.size > 2 * 1024 * 1024) {
        throw new MitraError(400, 'Ukuran file foto maksimal 2 MB.');
      }

      const ext = ALLOWED_EXTENSIONS[file.type];
      if (!ext) {
        throw new MitraError(400, 'Format foto harus PNG, JPG, WebP, atau SVG.');
      }

      const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'venues');
      await mkdir(uploadDir, { recursive: true });
      const filename = `${randomUUID()}.${ext}`;
      const buffer = Buffer.from(await file.arrayBuffer());
      await writeFile(path.join(uploadDir, filename), buffer);

      const photo = await addVenuePhotoRecord(user.id, venueId, {
        url: `/uploads/venues/${filename}`,
        alt,
        kategori: kategoriRaw as PhotoCategory,
      });

      return NextResponse.json({ photo }, { status: 201 });
    }

    const body = (await request.json()) as {
      venueId?: string;
      url?: string;
      alt?: string;
      kategori?: string;
    };
    if (!body.venueId || !body.url || !body.alt || !VALID_CATEGORIES.has(body.kategori ?? '')) {
      throw new MitraError(400, 'Data foto tidak lengkap.');
    }
    if (!body.url.startsWith('/') && !body.url.startsWith('https://')) {
      throw new MitraError(400, 'URL foto harus berupa path lokal atau HTTPS.');
    }

    const photo = await addVenuePhotoRecord(user.id, body.venueId, {
      url: body.url,
      alt: body.alt,
      kategori: body.kategori as PhotoCategory,
    });

    return NextResponse.json({ photo }, { status: 201 });
  } catch (error) {
    return handleMitraApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireRole('mitra');
    const { searchParams } = new URL(request.url);
    const photoId = searchParams.get('id');
    if (!photoId) {
      throw new MitraError(400, 'Parameter id foto wajib diisi.');
    }
    await deleteVenuePhotoRecord(user.id, photoId);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleMitraApiError(error);
  }
}
