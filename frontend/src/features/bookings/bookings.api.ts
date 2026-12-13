import { get, post } from '@/lib/api-client';
import type { BookingWithEvent, BookTicketsRequest } from './bookings.types';

export function getMyBookings(
  accessToken: string,
): Promise<BookingWithEvent[]> {
  return get<BookingWithEvent[]>('/bookings/me', { token: accessToken });
}

export function cancelBooking(
  accessToken: string,
  bookingId: string,
): Promise<BookingWithEvent> {
  return post<BookingWithEvent, undefined>(
    `/bookings/${bookingId}/cancel`,
    undefined,
    { token: accessToken },
  );
}

export function bookEvent(
  accessToken: string,
  eventId: string,
  request: BookTicketsRequest,
): Promise<BookingWithEvent> {
  return post<BookingWithEvent, BookTicketsRequest>(
    `/events/${eventId}/book`,
    request,
    { token: accessToken },
  );
}
