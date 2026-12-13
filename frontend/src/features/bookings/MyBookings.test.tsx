import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthContextValue } from '@/features/auth/auth.context';
import type { EventSummary } from '@/features/events/event.types';
import type { BookingWithEvent } from './bookings.types';
import { MyBookings } from './MyBookings';

const authState = vi.hoisted(() => ({
  value: null as AuthContextValue | null,
}));

vi.mock('@/features/auth/auth.context', () => ({
  useAuth: () => authState.value,
}));

vi.mock('./bookings.api', () => ({
  getMyBookings: vi.fn(),
  cancelBooking: vi.fn(),
}));

import { cancelBooking, getMyBookings } from './bookings.api';

const mockedGetMyBookings = vi.mocked(getMyBookings);
const mockedCancelBooking = vi.mocked(cancelBooking);

const futureEvent: EventSummary = {
  id: 'event-1',
  eventCode: 'EVT-1',
  name: 'Indie After Hours',
  venue: 'antiSOCIAL, Mumbai',
  category: 'CONCERT',
  startsAt: '2099-12-31T20:30:00.000Z',
  ticketPrice: '899.00',
  seatsAvailable: 95,
  deletedAt: null,
  createdAt: '2026-12-13T10:00:00.000Z',
  updatedAt: '2026-12-13T10:00:00.000Z',
};

const confirmedBooking: BookingWithEvent = {
  id: 'booking-confirmed',
  eventId: futureEvent.id,
  userId: 'user-1',
  tickets: 2,
  unitPrice: '749.00',
  totalPrice: '1498.00',
  status: 'CONFIRMED',
  bookedAt: '2026-12-13T10:00:00.000Z',
  cancelledAt: null,
  event: futureEvent,
};

const cancelledBooking: BookingWithEvent = {
  ...confirmedBooking,
  id: 'booking-cancelled',
  status: 'CANCELLED',
  cancelledAt: '2026-12-13T11:00:00.000Z',
};

const auth: AuthContextValue = {
  user: {
    id: 'user-1',
    name: 'Morgan Lee',
    email: 'morgan@example.com',
    role: 'USER',
    createdAt: '2026-12-13T10:00:00.000Z',
  },
  accessToken: 'fixture-token',
  isAuthenticated: true,
  isAdmin: false,
  isInitializing: false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  invalidateSession: vi.fn(),
  handleAuthenticatedRequestFailure: vi.fn(),
};

function renderPage() {
  authState.value = auth;
  return render(
    <MemoryRouter>
      <MyBookings />
    </MemoryRouter>,
  );
}

describe('MyBookings', () => {
  beforeEach(() => {
    mockedGetMyBookings.mockReset();
    mockedCancelBooking.mockReset();
    vi.mocked(auth.handleAuthenticatedRequestFailure).mockReset();
  });

  it('loads authenticated booking history and renders historical prices', async () => {
    mockedGetMyBookings.mockResolvedValue([confirmedBooking]);
    renderPage();

    expect(await screen.findByText('Indie After Hours')).toBeInTheDocument();
    expect(screen.getByText('2 tickets')).toBeInTheDocument();
    expect(screen.getByText('₹749')).toBeInTheDocument();
    expect(screen.getByText('₹1,498')).toBeInTheDocument();
    expect(screen.getByText('BOOKING-CONFIRMED')).toBeInTheDocument();
    expect(mockedGetMyBookings).toHaveBeenCalledWith('fixture-token');
  });

  it('shows loading skeletons, then an empty state', async () => {
    mockedGetMyBookings.mockReturnValue(
      new Promise((resolve) => {
        setTimeout(() => resolve([]), 100);
      }),
    );
    renderPage();

    expect(screen.getAllByRole('status').length).toBeGreaterThan(0);
    expect(await screen.findByText('No bookings yet')).toBeInTheDocument();
  });

  it('shows error and retry states', async () => {
    mockedGetMyBookings
      .mockRejectedValueOnce(new Error('Unable to load bookings'))
      .mockResolvedValueOnce([confirmedBooking]);
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to load bookings',
    );
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('Indie After Hours')).toBeInTheDocument();
  });

  it('filters confirmed and cancelled bookings locally', async () => {
    mockedGetMyBookings.mockResolvedValue([confirmedBooking, cancelledBooking]);
    renderPage();

    await screen.findAllByText('Indie After Hours');
    await userEvent
      .setup()
      .click(screen.getByRole('tab', { name: 'Cancelled' }));

    expect(screen.getAllByText('BOOKING-CANCELLED').length).toBeGreaterThan(0);
    await userEvent
      .setup()
      .click(screen.getByRole('tab', { name: 'Confirmed' }));
    expect(screen.getByText('BOOKING-CONFIRMED')).toBeInTheDocument();
  });

  it('shows cancellation only for confirmed future events and opens confirmation', async () => {
    const pastEvent = {
      ...futureEvent,
      startsAt: '2020-01-01T20:30:00.000Z',
    };
    mockedGetMyBookings.mockResolvedValue([
      confirmedBooking,
      { ...confirmedBooking, id: 'booking-past', event: pastEvent },
    ]);
    renderPage();

    await screen.findAllByText('Indie After Hours');
    const cancelButtons = screen.getAllByRole('button', {
      name: 'Cancel booking',
    });
    expect(cancelButtons).toHaveLength(1);

    await userEvent.setup().click(cancelButtons[0]);
    expect(
      screen.getByRole('dialog', { name: 'Cancel booking' }),
    ).toBeInTheDocument();
  });

  it('successfully cancels, updates the status and preserves history', async () => {
    mockedGetMyBookings.mockResolvedValue([confirmedBooking]);
    mockedCancelBooking.mockResolvedValue({
      ...confirmedBooking,
      status: 'CANCELLED',
      cancelledAt: '2026-12-13T11:00:00.000Z',
    });
    renderPage();

    await screen.findByText('Indie After Hours');
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Cancel booking' }));
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Confirm cancellation' }));

    await waitFor(() =>
      expect(screen.getByText('BOOKING-CANCELLED')).toBeInTheDocument(),
    );
    expect(mockedCancelBooking).toHaveBeenCalledWith(
      'fixture-token',
      'booking-confirmed',
    );
  });

  it('prevents duplicate cancellation submissions while pending', async () => {
    let resolveCancel!: (booking: BookingWithEvent) => void;
    mockedGetMyBookings.mockResolvedValue([confirmedBooking]);
    mockedCancelBooking.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCancel = resolve;
        }) as Promise<BookingWithEvent>,
    );
    renderPage();

    await screen.findByText('Indie After Hours');
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Cancel booking' }));
    const confirm = screen.getByRole('button', {
      name: 'Confirm cancellation',
    });
    fireEvent.click(confirm);
    fireEvent.click(confirm);

    expect(mockedCancelBooking).toHaveBeenCalledTimes(1);
    resolveCancel({
      ...confirmedBooking,
      status: 'CANCELLED',
      cancelledAt: '2026-12-13T11:00:00.000Z',
    });
  });

  it('shows organizer-cancellation messaging for cancelled bookings on deleted events', async () => {
    const deletedEvent = {
      ...futureEvent,
      deletedAt: '2026-12-13T12:00:00.000Z',
    };
    mockedGetMyBookings.mockResolvedValue([
      {
        ...cancelledBooking,
        event: deletedEvent,
      },
    ]);

    renderPage();

    expect(
      await screen.findByText('Event cancelled by organizer'),
    ).toBeInTheDocument();
  });

  it('shows organizer-cancellation messaging for cancelled bookings on deleted events', async () => {
    const deletedEvent = {
      ...futureEvent,
      deletedAt: '2026-12-13T12:00:00.000Z',
    };
    mockedGetMyBookings.mockResolvedValue([
      {
        ...cancelledBooking,
        event: deletedEvent,
      },
    ]);

    renderPage();

    expect(
      await screen.findByText('Event cancelled by organizer'),
    ).toBeInTheDocument();
  });

  it('shows cancellation conflict and authenticated 401 handling', async () => {
    mockedGetMyBookings.mockResolvedValue([confirmedBooking]);
    mockedCancelBooking
      .mockRejectedValueOnce({
        status: 409,
        message: 'Event has already started',
      })
      .mockRejectedValueOnce({ status: 401, message: 'Unauthorized' });
    renderPage();

    await screen.findByText('Indie After Hours');
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Cancel booking' }));
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Confirm cancellation' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Event has already started',
    );

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Confirm cancellation' }));

    await waitFor(() =>
      expect(auth.handleAuthenticatedRequestFailure).toHaveBeenCalledWith(
        expect.objectContaining({ status: 401 }),
      ),
    );
  });
});
