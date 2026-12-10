-- =============================================================================
-- Izin tabel untuk peran API (Tahap 1).
-- Proyek ini tidak memberi izin otomatis ke tabel baru, jadi setiap tabel diberi izin
-- eksplisit di sini. Izin hanya membuka pintu; baris yang boleh dibaca/diubah tetap dibatasi RLS.
-- Tabel baru di migrasi berikutnya WAJIB menambahkan grant-nya sendiri.
-- =============================================================================

-- service_role (secret key, hanya di server): akses penuh, melewati RLS.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- anon (pengunjung tanpa login): hanya membaca data venue publik dan ketersediaan slot.
grant select on
  public.venues, public.venue_contacts, public.facilities, public.venue_facilities,
  public.venue_photos, public.courts, public.price_rules, public.addons,
  public.slot_availability
  to anon;

-- authenticated (mitra, admin, pemantau, pemain): baca semua tabel (RLS menyaring baris).
grant select on all tables in schema public to authenticated;

-- Penulisan oleh pengguna login, sesuai kebijakan RLS di skema_awal.
grant insert, update, delete on
  public.venues, public.venue_contacts, public.facilities, public.venue_facilities,
  public.venue_photos, public.courts, public.price_rules, public.addons, public.slot_blocks,
  public.venue_members, public.refunds, public.payouts
  to authenticated;
grant update on
  public.profiles, public.customers, public.venue_applications, public.bookings
  to authenticated;
-- customers, bookings, booking_slots, booking_addons, payments, analytics_events, daily_stats,
-- dan admin_audit_log tidak pernah ditulis langsung oleh pengguna: lewat RPC/server.
