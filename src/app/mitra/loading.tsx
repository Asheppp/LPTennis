export default function MitraLoading() {
  return (
    <div aria-busy="true" aria-label="Memuat dashboard mitra" className="bg-bg flex min-h-dvh">
      <div className="bg-navy-900 hidden w-64 shrink-0 lg:block" />
      <div className="flex-1 space-y-6 p-6 lg:p-8">
        <div className="rounded-control bg-border h-10 w-64 animate-pulse" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-card-sm bg-surface h-24 animate-pulse" />
          ))}
        </div>
        <div className="rounded-card-lg bg-surface h-80 animate-pulse" />
      </div>
    </div>
  );
}
