export type EventCategory =
  'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE' | 'OTHER';

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: EventCategory;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
}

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

export interface CreateEventRequest {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface UpdateEventRequest {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  startsAt?: string;
  ticketPrice?: number;
}
