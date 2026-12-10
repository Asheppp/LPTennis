-- =============================================================================
-- Uji beban admin (Tahap 6): setelah 100.000 event uji dimasukkan sekaligus, planner masih
-- memakai statistik lama sampai autovacuum berjalan, sehingga admin_summary sempat melewati
-- batas waktu. Skrip `npm run db:uji-beban` memanggil fungsi ini untuk memperbarui statistik
-- tabel kunjungan sebelum mengukur. Hanya service_role.
-- =============================================================================

create or replace function public.analisis_tabel_kunjungan()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  analyze public.analytics_events;
  analyze public.daily_stats;
end;
$$;

revoke all on function public.analisis_tabel_kunjungan() from public, anon, authenticated;
grant execute on function public.analisis_tabel_kunjungan() to service_role;
