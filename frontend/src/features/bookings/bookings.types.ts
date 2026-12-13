import type { EventSummary } from '@/features/events/event.types';

export interface BookTicketsRequest {
  tickets: number;
}

export interface BookingWithEvent {
  id: string;
  eventId: string;
  userId: string;
  tickets: number;
  unitPrice: number | string;
  totalPrice: number | string;
  status: 'CONFIRMED' | 'CANCELLED';
  bookedAt: string;
  cancelledAt: string | null;
  event: EventSummary;
}
