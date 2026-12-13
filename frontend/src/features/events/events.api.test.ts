import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addEventSeats,
  buildEventSearchParams,
  createEvent,
  deleteEvent,
  getUpcomingEvents,
  searchUpcomingEvents,
  updateEvent,
} from './events.api';

vi.mock('@/lib/api-client', async () => {
  const actual =
    await vi.importActual<typeof import('@/lib/api-client')>(
      '@/lib/api-client',
    );
  return {
    ...actual,
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    del: vi.fn(),
  };
});

import { del, get, post, put } from '@/lib/api-client';

const mockedGet = vi.mocked(get);
const mockedPost = vi.mocked(post);
const mockedPut = vi.mocked(put);
const mockedDel = vi.mocked(del);

describe('events API wrapper', () => {
  beforeEach(() => {
    mockedGet.mockReset();
    mockedPost.mockReset();
    mockedPut.mockReset();
    mockedDel.mockReset();
    mockedDel.mockReset();
  });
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

  it('posts a complete event creation payload with the bearer token', async () => {
    const created = {
      id: 'event-created',
      eventCode: 'EVT-ZERO',
      name: 'Community Open Day',
      venue: 'Civic Hall',
      category: 'OTHER' as const,
      startsAt: '2027-01-20T10:30:00.000Z',
      ticketPrice: '0.00',
      seatsAvailable: 0,
      deletedAt: null,
      createdAt: '2026-12-13T10:00:00.000Z',
      updatedAt: '2026-12-13T10:00:00.000Z',
    };
    mockedPost.mockResolvedValue(created);

    await expect(
      createEvent('fixture-token', {
        eventCode: 'EVT-ZERO',
        name: 'Community Open Day',
        venue: 'Civic Hall',
        category: 'OTHER',
        startsAt: '2027-01-20T10:30:00.000Z',
        ticketPrice: 0,
        seatsAvailable: 0,
      }),
    ).resolves.toEqual(created);
    expect(mockedPost).toHaveBeenCalledWith(
      '/events',
      expect.objectContaining({ ticketPrice: 0, seatsAvailable: 0 }),
      { token: 'fixture-token' },
    );
  });

  it('puts an inventory-free update payload with the bearer token', async () => {
    const updated = {
      id: 'event-1',
      eventCode: 'EVT-1',
      name: 'Midnight Echoes XL',
      venue: 'Bangalore Arena',
      category: 'CONCERT' as const,
      startsAt: '2026-12-31T20:00:00.000Z',
      ticketPrice: '1299.50',
      seatsAvailable: 42,
      deletedAt: null,
      createdAt: '2026-12-13T10:00:00.000Z',
      updatedAt: '2026-12-13T10:00:00.000Z',
    };
    mockedPut.mockResolvedValue(updated);

    await expect(
      updateEvent('fixture-token', 'event-1', {
        name: 'Midnight Echoes XL',
        ticketPrice: 1299.5,
      }),
    ).resolves.toEqual(updated);
    expect(mockedPut).toHaveBeenCalledWith(
      '/events/event-1',
      expect.not.objectContaining({ seatsAvailable: expect.anything() }),
      { token: 'fixture-token' },
    );
  });

  it('posts additional seats with the bearer token', async () => {
    const updated = {
      id: 'event-1',
      eventCode: 'EVT-1',
      name: 'Midnight Echoes',
      venue: 'Bangalore Arena',
      category: 'CONCERT' as const,
      startsAt: '2026-12-31T20:00:00.000Z',
      ticketPrice: '1499.00',
      seatsAvailable: 15,
      deletedAt: null,
      createdAt: '2026-12-13T10:00:00.000Z',
      updatedAt: '2026-12-13T10:00:00.000Z',
    };
    mockedPost.mockResolvedValue(updated);

    await expect(
      addEventSeats('fixture-token', 'event-1', 15),
    ).resolves.toEqual(updated);
    expect(mockedPost).toHaveBeenCalledWith(
      '/events/event-1/add-seats',
      { seats: 15 },
      { token: 'fixture-token' },
    );
  });

  it('deletes an event with the bearer token', async () => {
    mockedDel.mockResolvedValue(undefined);

    await deleteEvent('fixture-token', 'event-1');

    expect(mockedDel).toHaveBeenCalledWith('/events/event-1', {
      token: 'fixture-token',
    });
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
