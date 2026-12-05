export default function VenueDetailLoading() {
  return (
    <div aria-busy="true" aria-label="Memuat detail venue" className="bg-bg min-h-dvh">
      <div className="bg-navy-900 h-[76px]" />
      <div className="lp-container space-y-6 py-10">
        <div className="rounded-control bg-border h-5 w-64 animate-pulse" />
        <div className="rounded-control bg-border h-10 w-80 animate-pulse" />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-card-sm bg-border h-[300px] animate-pulse md:col-span-2" />
          <div className="rounded-card-sm bg-border h-[300px] animate-pulse" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-card-sm bg-surface h-28 animate-pulse" />
          ))}
        </div>
      </div>
    </div>
  );
}
