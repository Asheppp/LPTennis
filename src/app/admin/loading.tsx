export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-label="Memuat dashboard admin" className="bg-bg flex min-h-dvh">
      <div className="bg-navy-900 hidden w-64 shrink-0 lg:block" />
      <div className="flex-1 space-y-6 p-6 lg:p-8">
        <div className="rounded-control bg-border h-10 w-72 animate-pulse" />
        <div className="rounded-card-lg bg-surface h-96 animate-pulse" />
      </div>
    </div>
  );
}
