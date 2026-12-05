export default function HomeLoading() {
  return (
    <div aria-busy="true" aria-label="Memuat beranda LP Tennis" className="bg-bg min-h-dvh">
      <div className="bg-navy-900 h-[100svh] p-8">
        <div className="lp-container flex h-full flex-col justify-end gap-6 pb-8">
          <div className="rounded-control bg-navy-700 h-4 w-48 animate-pulse" />
          <div className="rounded-control bg-navy-700 h-14 w-80 animate-pulse" />
          <div className="rounded-card bg-navy-700 h-24 w-full animate-pulse" />
        </div>
      </div>

      <div className="lp-container py-16">
        <div className="rounded-control bg-border h-8 w-64 animate-pulse" />
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-card-lg border-border bg-surface h-80 animate-pulse border"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
