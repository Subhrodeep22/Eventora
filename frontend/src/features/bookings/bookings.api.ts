import { post } from '@/lib/api-client';
import type { BookingWithEvent, BookTicketsRequest } from './bookings.types';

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
