export interface BookingConfirmationPayload {
  bookingCode: string;
  customerName: string;
  customerWa: string;
  customerEmail?: string | null;
  venueName: string;
  courtName: string;
  dateLabel: string;
  hoursLabel: string;
  totalAmount: number;
  ticketUrl: string;
}

export interface BookingCancellationPayload {
  bookingCode: string;
  customerName: string;
  customerWa: string;
  customerEmail?: string | null;
  venueName: string;
  reason: string;
}

export interface Notifier {
  sendBookingConfirmation(payload: BookingConfirmationPayload): Promise<void>;
  sendBookingCancellation(payload: BookingCancellationPayload): Promise<void>;
}
