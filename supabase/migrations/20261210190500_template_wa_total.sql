-- Hapus kata "Perkiraan" pada baris total di template konfirmasi WhatsApp pemain → admin.
update public.settings
set nilai = to_jsonb(replace(nilai #>> '{}', 'Perkiraan total : {total}', 'Total        : {total}'))
where kunci = 'template_wa_konfirmasi'
  and (nilai #>> '{}') like '%Perkiraan total : {total}%';
