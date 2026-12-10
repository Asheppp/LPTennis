import { FormDaftarVenue } from '@/components/daftar-venue/form-daftar-venue';
import { bookingOnlineAktif } from '@/lib/store/booking-wa-server';

export default function DaftarVenuePage() {
  // Dengan Supabase, pengajuan disimpan ke `venue_applications`; tanpa itu tetap mode prototipe.
  return <FormDaftarVenue online={bookingOnlineAktif()} />;
}
