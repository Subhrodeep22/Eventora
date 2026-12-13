import { get } from '@/lib/api-client';
import type { EventSearchFilters, EventSummary } from './event.types';

export function buildEventSearchParams(
  filters: EventSearchFilters,
): URLSearchParams {
  const params = new URLSearchParams();
  const entries: Array<[keyof EventSearchFilters, string | number]> = [
    ['name', filters.name ?? ''],
    ['venue', filters.venue ?? ''],
    ['category', filters.category ?? ''],
    ['startDate', filters.startDate ?? ''],
    ['endDate', filters.endDate ?? ''],
    ['minPrice', filters.minPrice ?? ''],
    ['maxPrice', filters.maxPrice ?? ''],
  ];

  for (const [key, value] of entries) {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed) params.set(key, trimmed);
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      params.set(key, String(value));
    }
  }

  return params;
}

export function searchUpcomingEvents(
  accessToken: string,
  filters: EventSearchFilters,
  signal?: AbortSignal,
): Promise<EventSummary[]> {
  const params = buildEventSearchParams(filters);
  const query = params.toString();
  const path = query ? `/events/search?${query}` : '/events/search';
  return get<EventSummary[]>(path, { token: accessToken, signal });
}

export function getUpcomingEvents(
  accessToken: string,
): Promise<EventSummary[]> {
  return get<EventSummary[]>('/events', { token: accessToken });
}
