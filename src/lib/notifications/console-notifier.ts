import { formatRupiah } from '@/lib/format';
import type { BookingCancellationPayload, BookingConfirmationPayload, Notifier } from './types';

/**
 * Implementasi awal Notifier yang mencetak pesan WhatsApp dan Email ke console.
 */
export class ConsoleNotifier implements Notifier {
  async sendBookingConfirmation(payload: BookingConfirmationPayload): Promise<void> {
    const waMessage = [
      `[WHATSAPP -> ${payload.customerWa}]`,
      `Halo ${payload.customerName}, booking lapangan tenis kamu sudah LUNAS!`,
      `Kode: ${payload.bookingCode}`,
      `Venue: ${payload.venueName} (${payload.courtName})`,
      `Jadwal: ${payload.dateLabel} · ${payload.hoursLabel} WIB`,
      `Total: ${formatRupiah(payload.totalAmount)}`,
      `E-tiket & QR: ${payload.ticketUrl}`,
    ].join('\n');

    console.info(waMessage);

    if (payload.customerEmail) {
      const emailMessage = [
        `[EMAIL -> ${payload.customerEmail}]`,
        `Subjek: E-Tiket LP Tennis ${payload.bookingCode} (${payload.venueName})`,
        `Tunjukkan QR di halaman ${payload.ticketUrl} saat check-in di lokasi.`,
      ].join('\n');
      console.info(emailMessage);
    }
  }

  async sendBookingCancellation(payload: BookingCancellationPayload): Promise<void> {
    console.info(
      `[WHATSAPP -> ${payload.customerWa}] Booking ${payload.bookingCode} di ${payload.venueName} dibatalkan (${payload.reason}). Slot telah dilepas kembali.`,
    );
    if (payload.customerEmail) {
      console.info(
        `[EMAIL -> ${payload.customerEmail}] Pembatalan booking ${payload.bookingCode}: ${payload.reason}.`,
      );
    }
  }
}
