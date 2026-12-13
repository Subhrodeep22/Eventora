import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-client';
import { getUpcomingEvents } from './events.api';

vi.mock('@/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api-client')>(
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

  it('preserves API errors for the authenticated caller to invalidate', async () => {
    const error = new ApiError('Unauthorized', 401);
    mockedGet.mockRejectedValue(error);

    await expect(getUpcomingEvents('expired-token')).rejects.toBe(error);
  });
});
