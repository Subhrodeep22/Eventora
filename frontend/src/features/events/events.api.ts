import { get } from '@/lib/api-client';
import type { EventSummary } from './event.types';

export function getUpcomingEvents(
  accessToken: string,
): Promise<EventSummary[]> {
  return get<EventSummary[]>('/events', { token: accessToken });
}
