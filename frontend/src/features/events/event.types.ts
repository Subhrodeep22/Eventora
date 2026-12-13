export type EventCategory =
  'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE' | 'OTHER';

export interface EventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: number | string;
  seatsAvailable: number;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
