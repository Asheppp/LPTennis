'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { simpanPengaturanAction } from '@/app/admin/actions';
import { isiTemplate } from '@/components/mitra/bersama';
import { Button } from '@/components/ui/button';
import { showToast } from '@/components/ui/toast';
import { cn } from '@/lib/format';

type Nilai = Record<string, string | number>;

const TAB = [
  { id: 'wa', label: 'WhatsApp' },
  { id: 'bayar', label: 'Pembayaran' },
  { id: 'template', label: 'Template pesan' },
  { id: 'batas', label: 'Batas waktu' },
] as const;

const TEMPLATE = [
  { kunci: 'template_wa_konfirmasi', label: 'Pemain → admin: minta konfirmasi' },
  { kunci: 'template_wa_bayar', label: 'Admin → pemain: tersedia, silakan bayar' },
  { kunci: 'template_wa_tunai', label: 'Admin → pemain: tersedia, bayar tunai di venue' },
  { kunci: 'template_wa_pengingat', label: 'Admin → pemain: pengingat bayar' },
  { kunci: 'template_wa_lunas', label: 'Admin → pemain: lunas + e-tiket' },
  { kunci: 'template_wa_tolak', label: 'Admin → pemain: ditolak' },
  { kunci: 'template_wa_batal', label: 'Admin → pemain: batal / hangus' },
] as const;

const BATAS = [
  {
    kunci: 'batas_konfirmasi_menit',
    label: 'Batas konfirmasi admin',
    bantuan: 'Booking hangus bila admin belum mengonfirmasi dalam waktu ini (5–1440 menit).',
  },
  {
    kunci: 'batas_bayar_menit',
    label: 'Batas bayar setelah dikonfirmasi',
    bantuan: 'Waktu bagi pemain untuk membayar setelah dikonfirmasi (15–2880 menit).',
  },
  {
    kunci: 'batas_bayar_sebelum_main_menit',
    label: 'Paling lambat sebelum jam main',
    bantuan: 'Batas bayar dipotong bila lebih dekat ke jam main dari angka ini (0–1440 menit).',
  },
] as const;

/** Data contoh untuk pratinjau template (bukan data asli). */
const CONTOH: Record<string, string> = {
  kode: 'LP-8K2Q',
  nama: 'Budi',
  venue: 'Contoh Tennis Court',
  lapangan: 'Lapangan 1',
  tanggal: 'Sabtu, 12 Des 2026',
  jam: '07.00–09.00',
  durasi: '2',
  tambahan: 'Sewa raket ×1',
  total: 'Rp200.000',
  link_cek: 'https://lptennis.example/cek-pesanan',
  link_tiket: 'https://lptennis.example/tiket/LP-8K2Q',
  link_venue: 'https://lptennis.example/venue/contoh',
  batas_bayar: 'Sabtu, 12 Des 2026 05.00 WIB',
  alasan: 'Lapangan sedang diperbaiki',
};

const kelasInput =
  'rounded-control border-border-strong text-ink w-full border bg-white px-3 py-2 text-[14px] min-h-[44px]';

export function FormPengaturan({ awal }: { awal: Nilai }) {
  const router = useRouter();
  const [tab, setTab] = useState<(typeof TAB)[number]['id']>('wa');
  const [nilai, setNilai] = useState<Nilai>(awal);
  const [template, setTemplate] = useState<string>(TEMPLATE[0].kunci);
  const [sibuk, mulai] = useTransition();

  const berubah = Object.keys(nilai).filter((k) => String(nilai[k]) !== String(awal[k] ?? ''));
  const ubah = (k: string, v: string | number) => setNilai((x) => ({ ...x, [k]: v }));
  const teks = (k: string) => String(nilai[k] ?? '');
  const instruksiContoh = /\[NAMA BANK\]|\[NO REKENING\]/.test(teks('instruksi_bayar'));

  function simpan() {
    mulai(async () => {
      const kirim = Object.fromEntries(berubah.map((k) => [k, nilai[k] as string | number]));
      const hasil = await simpanPengaturanAction(kirim);
      if (!hasil.ok) showToast(hasil.pesan, 'danger');
      else {
        showToast('Pengaturan disimpan. Booking baru langsung memakai nilai ini.', 'success');
        router.refresh();
      }
    });
  }

  return (
    <div className="border-border rounded-[14px] border bg-white">
      <div role="tablist" aria-label="Bagian pengaturan" className="border-border flex flex-wrap gap-1 border-b px-3 pt-2">
        {TAB.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              '-mb-px min-h-[44px] border-b-2 px-3 text-[14px] font-semibold',
              tab === t.id ? 'border-navy-900 text-ink' : 'text-muted hover:text-ink border-transparent',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="space-y-4 p-4 sm:p-5" role="tabpanel">
        {tab === 'wa' ? (
          <label className="block max-w-md">
            <span className="text-ink text-[13px] font-semibold">Nomor WhatsApp admin</span>
            <input
              value={teks('wa_admin')}
              onChange={(e) => ubah('wa_admin', e.target.value)}
              inputMode="tel"
              placeholder="0812xxxxxxxx"
              className={cn(kelasInput, 'mt-1.5 tabular-nums')}
            />
            <span className="text-muted mt-1 block text-[12px]">
              Tujuan pesan konfirmasi dari pemain untuk venue yang belum punya nomor sendiri. Disimpan dengan awalan 62.
            </span>
          </label>
        ) : null}

        {tab === 'bayar' ? (
          <label className="block max-w-2xl">
            <span className="text-ink text-[13px] font-semibold">Instruksi pembayaran</span>
            <textarea
              value={teks('instruksi_bayar')}
              onChange={(e) => ubah('instruksi_bayar', e.target.value)}
              rows={4}
              className={cn(kelasInput, 'mt-1.5')}
            />
            <span className="text-muted mt-1 block text-[12px]">
              Mengisi variabel {'{instruksi_bayar}'} di template. Pembayaran tetap manual (simulasi, tanpa payment gateway).
            </span>
            {instruksiContoh ? (
              <span role="alert" className="text-danger mt-1 block text-[13px] font-semibold">
                Masih berisi teks contoh [NAMA BANK]/[NO REKENING]. Ganti dengan rekening sungguhan.
              </span>
            ) : null}
          </label>
        ) : null}

        {tab === 'template' ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <label className="block">
                <span className="text-ink text-[13px] font-semibold">Template</span>
                <select value={template} onChange={(e) => setTemplate(e.target.value)} className={cn(kelasInput, 'mt-1.5')}>
                  {TEMPLATE.map((t) => (
                    <option key={t.kunci} value={t.kunci}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="mt-3 block">
                <span className="sr-only">Isi template</span>
                <textarea
                  value={teks(template)}
                  onChange={(e) => ubah(template, e.target.value)}
                  rows={14}
                  className={cn(kelasInput, 'font-mono text-[13px]')}
                />
              </label>
              <p className="text-muted mt-1 text-[12px]">
                Variabel: {'{kode} {nama} {venue} {lapangan} {tanggal} {jam} {durasi} {tambahan} {total} {instruksi_bayar} {batas_bayar} {alasan} {link_cek} {link_tiket} {link_venue}'}
              </p>
            </div>
            <div>
              <p className="text-ink text-[13px] font-semibold">Pratinjau (data contoh)</p>
              <div className="mt-1.5 rounded-[12px] bg-[#E7F6E7] p-4">
                <p className="text-ink text-[14px] whitespace-pre-wrap">
                  {isiTemplate(teks(template), { ...CONTOH, instruksi_bayar: teks('instruksi_bayar') })}
                </p>
              </div>
            </div>
          </div>
        ) : null}

        {tab === 'batas' ? (
          <div className="grid max-w-3xl gap-4 sm:grid-cols-3">
            {BATAS.map((b) => (
              <label key={b.kunci} className="block">
                <span className="text-ink text-[13px] font-semibold">{b.label}</span>
                <span className="mt-1.5 flex items-center gap-2">
                  <input
                    type="number"
                    inputMode="numeric"
                    value={teks(b.kunci)}
                    onChange={(e) => ubah(b.kunci, e.target.value)}
                    className={cn(kelasInput, 'tabular-nums')}
                  />
                  <span className="text-muted text-[13px]">menit</span>
                </span>
                <span className="text-muted mt-1 block text-[12px]">{b.bantuan}</span>
              </label>
            ))}
          </div>
        ) : null}

        <div className="border-border flex flex-wrap items-center justify-end gap-2 border-t pt-4">
          {berubah.length ? (
            <>
              <span className="text-muted mr-auto text-[13px]">{berubah.length} perubahan belum disimpan</span>
              <Button variant="ghost" onClick={() => setNilai(awal)} disabled={sibuk}>
                Urungkan
              </Button>
            </>
          ) : null}
          <Button onClick={simpan} disabled={!berubah.length || sibuk} data-testid="simpan-pengaturan">
            {sibuk ? 'Menyimpan…' : 'Simpan pengaturan'}
          </Button>
        </div>
      </div>
    </div>
  );
}
