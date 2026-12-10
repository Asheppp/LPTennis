-- =============================================================================
-- RPC untuk pemain hanya lewat server (temuan advisor keamanan Supabase, 2026-12-10).
-- create_booking, cancel_booking, get_booking_public, dan mark_wa_opened sebelumnya bisa
-- dipanggil langsung dengan publishable key, sehingga Turnstile dan rate limit di server action
-- bisa dilewati. Sekarang hanya service_role (server action dengan secret key) yang boleh.
-- Fungsi admin/mitra tetap untuk authenticated karena butuh auth.uid() dan mengecek peran.
-- =============================================================================

revoke execute on function
  public.create_booking(uuid, uuid, date, integer, integer, text, text, text, jsonb, uuid, uuid),
  public.cancel_booking(text, text),
  public.get_booking_public(text, text),
  public.mark_wa_opened(text, text)
  from anon, authenticated;

grant execute on function
  public.create_booking(uuid, uuid, date, integer, integer, text, text, text, jsonb, uuid, uuid),
  public.cancel_booking(text, text),
  public.get_booking_public(text, text),
  public.mark_wa_opened(text, text)
  to service_role;
