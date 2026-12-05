import { SiteHeader } from '@/components/layout/site-header';

/**
 * Skeleton berbentuk halaman venue (bukan spinner), dipakai bila halaman belum di-prefetch.
 * Tinggi tiap blok sama dengan halaman aslinya supaya tidak ada pergeseran tata letak.
 */
export default function VenueLoading() {
  const block = 'bg-border animate-pulse motion-reduce:animate-none';
  return (
    <>
      <SiteHeader mode="solid" />
      <main
        aria-busy="true"
        aria-label="Memuat halaman venue"
        className="lp-container flex-1 pt-4 pb-12 sm:pt-6"
      >
        <div className="flex min-h-[44px] items-center">
          <div className={`rounded-control h-4 w-44 ${block}`} />
        </div>
        <div className="border-border mt-1 flex items-center justify-between gap-3 border-b pb-4">
          <div className={`rounded-control h-5 w-64 ${block}`} />
        </div>
        <div className="mt-6 space-y-2.5">
          <div className={`rounded-control h-9 w-3/4 max-w-[420px] ${block}`} />
          <div className={`rounded-control h-4 w-1/2 max-w-[320px] ${block}`} />
        </div>
        {/* Galeri: 220 px di HP, 2 × 150 px + jarak di desktop */}
        <div className={`rounded-card-sm mt-6 h-[220px] md:h-[310px] ${block}`} />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className={`rounded-card h-[132px] ${block}`} />
          ))}
        </div>
      </main>
    </>
  );
}
