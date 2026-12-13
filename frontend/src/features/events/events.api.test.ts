import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildEventSearchParams,
  getUpcomingEvents,
  searchUpcomingEvents,
} from './events.api';

vi.mock('@/lib/api-client', async () => {
  const actual =
    await vi.importActual<typeof import('@/lib/api-client')>(
      '@/lib/api-client',
    );
  return {
    ...actual,
    get: vi.fn(),
  };
});

import { get } from '@/lib/api-client';

const mockedGet = vi.mocked(get);

describe('events API wrapper', () => {
  beforeEach(() => mockedGet.mockReset());
  afterEach(() => vi.restoreAllMocks());

  it('serializes only non-empty backend search parameters', () => {
    const params = buildEventSearchParams({
      name: '  Echoes  ',
      venue: 'Bengaluru',
      category: 'CONCERT',
      startDate: '2026-12-20',
      endDate: '',
      minPrice: 0,
      maxPrice: 1500,
    });

    expect(params.toString()).toBe(
      'name=Echoes&venue=Bengaluru&category=CONCERT&startDate=2026-12-20&minPrice=0&maxPrice=1500',
    );
  });

  it('requests combined server-side filters with the bearer token', async () => {
    const controller = new AbortController();
    mockedGet.mockResolvedValue([]);

    await searchUpcomingEvents(
      'fixture-token',
      {
        name: 'Midnight',
        venue: 'Gurugram',
        category: 'SPORTS',
        startDate: '2026-12-20',
        endDate: '2027-01-20',
        minPrice: 0,
        maxPrice: 1999,
      },
      controller.signal,
    );

    expect(mockedGet).toHaveBeenCalledWith(
      '/events/search?name=Midnight&venue=Gurugram&category=SPORTS&startDate=2026-12-20&endDate=2027-01-20&minPrice=0&maxPrice=1999',
      expect.objectContaining({
        token: 'fixture-token',
        signal: controller.signal,
      }),
    );
  });

  it('requests upcoming events with the explicit bearer token', async () => {
    const events = [
      {
        id: 'event-1',
        eventCode: 'EVT-1',
        name: 'Midnight Echoes',
        venue: 'Bangalore Arena',
        category: 'CONCERT',
        startsAt: '2026-12-31T20:00:00.000Z',
        ticketPrice: '1499.00',
        seatsAvailable: 42,
        deletedAt: null,
        createdAt: '2026-12-13T10:00:00.000Z',
        updatedAt: '2026-12-13T10:00:00.000Z',
      },
    ];
    mockedGet.mockResolvedValue(events);

    await expect(getUpcomingEvents('fixture-token')).resolves.toEqual(events);
    expect(mockedGet).toHaveBeenCalledWith('/events', {
      token: 'fixture-token',
    });
  });
});
