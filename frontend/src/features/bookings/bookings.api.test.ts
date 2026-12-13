import { beforeEach, describe, expect, it, vi } from 'vitest';
import { get, post } from '@/lib/api-client';
import { bookEvent, cancelBooking, getMyBookings } from './bookings.api';

vi.mock('@/lib/api-client', async () => {
  const actual =
    await vi.importActual<typeof import('@/lib/api-client')>(
      '@/lib/api-client',
    );
  return { ...actual, get: vi.fn(), post: vi.fn() };
});

const mockedGet = vi.mocked(get);
const mockedPost = vi.mocked(post);

describe('bookings API wrapper', () => {
  beforeEach(() => {
    mockedGet.mockReset();
    mockedPost.mockReset();
  });

  it('requests authenticated booking history', async () => {
    mockedGet.mockResolvedValue([]);

    await expect(getMyBookings('fixture-token')).resolves.toEqual([]);
    expect(mockedGet).toHaveBeenCalledWith('/bookings/me', {
      token: 'fixture-token',
    });
  });

  it('posts an authenticated cancellation request', async () => {
    mockedPost.mockResolvedValue({ id: 'booking-1' });

    await cancelBooking('fixture-token', 'booking-1');

    expect(mockedPost).toHaveBeenCalledWith(
      '/bookings/booking-1/cancel',
      undefined,
      { token: 'fixture-token' },
    );
  });

  it('posts the ticket quantity to the authenticated event booking endpoint', async () => {
    const booking = { id: 'booking-1', tickets: 2 };
    mockedPost.mockResolvedValue(booking);

    await expect(
      bookEvent('fixture-token', 'event-1', { tickets: 2 }),
    ).resolves.toBe(booking);

    expect(mockedPost).toHaveBeenCalledWith(
      '/events/event-1/book',
      { tickets: 2 },
      { token: 'fixture-token' },
    );
  });
});
