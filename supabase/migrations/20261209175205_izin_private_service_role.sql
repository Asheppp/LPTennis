-- Trigger di tabel publik memanggil fungsi di skema private atas nama peran yang menulis,
-- termasuk service_role (skrip server dan seed).
grant usage on schema private to service_role;
grant execute on all functions in schema private to service_role;
