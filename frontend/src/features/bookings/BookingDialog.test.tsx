import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventSummary } from '@/features/events/event.types';
import { BookingDialog } from './BookingDialog';
import { bookEvent } from './bookings.api';

vi.mock('./bookings.api', () => ({
  bookEvent: vi.fn(),
}));

const event: EventSummary = {
  id: '11111111-1111-4111-8111-111111111111',
  eventCode: 'EVT-BOOK-1',
  name: 'Midnight Echoes',
  venue: 'Bangalore Arena',
  category: 'CONCERT',
  startsAt: '2026-12-31T20:00:00.000Z',
  ticketPrice: '1499.00',
  seatsAvailable: 3,
  deletedAt: null,
  createdAt: '2026-12-13T10:00:00.000Z',
  updatedAt: '2026-12-13T10:00:00.000Z',
};

describe('BookingDialog', () => {
  beforeEach(() => vi.mocked(bookEvent).mockReset());

  it('opens as an accessible dialog with event details', async () => {
    const user = userEvent.setup();
    render(
      <BookingDialog
        accessToken="fixture-token"
        event={event}
        onClose={vi.fn()}
        onBooked={vi.fn()}
        open
      />,
    );

    expect(
      screen.getByRole('dialog', { name: 'Book Midnight Echoes' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Bangalore Arena')).toBeInTheDocument();
    expect(screen.getByText('₹1,499')).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Close booking dialog' }),
    );
  });

  it('enforces quantity boundaries and calculates the live INR total', async () => {
    const user = userEvent.setup();
    render(
      <BookingDialog
        accessToken="fixture-token"
        event={event}
        onClose={vi.fn()}
        onBooked={vi.fn()}
        open
      />,
    );

    const decrement = screen.getByRole('button', { name: 'Decrease quantity' });
    expect(decrement).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Increase quantity' }));
    await user.click(screen.getByRole('button', { name: 'Increase quantity' }));
    expect(screen.getByLabelText('Ticket quantity')).toHaveValue(3);
    expect(
      screen.getByRole('button', { name: 'Increase quantity' }),
    ).toBeDisabled();
    expect(screen.getByText('₹4,497')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Decrease quantity' }));
    expect(screen.getByLabelText('Ticket quantity')).toHaveValue(2);
  });

  it('submits the correct authenticated booking quantity', async () => {
    const user = userEvent.setup();
    vi.mocked(bookEvent).mockResolvedValue({
      id: 'booking-1',
      eventId: event.id,
      userId: 'user-1',
      tickets: 2,
      unitPrice: '1499.00',
      totalPrice: '2998.00',
      status: 'CONFIRMED',
      bookedAt: '2026-12-13T10:00:00.000Z',
      cancelledAt: null,
      event,
    });

    const onBooked = vi.fn();
    render(
      <BookingDialog
        accessToken="fixture-token"
        event={event}
        onClose={vi.fn()}
        onBooked={onBooked}
        open
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Increase quantity' }));
    await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

    expect(bookEvent).toHaveBeenCalledWith('fixture-token', event.id, {
      tickets: 2,
    });
    await waitFor(() => expect(onBooked).toHaveBeenCalledTimes(1));
  });

  it('prevents duplicate submissions while pending', async () => {
    let resolveBooking!: (value: unknown) => void;
    const submitBooking = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveBooking = resolve;
        }) as Promise<never>,
    );

    render(
      <BookingDialog
        accessToken="fixture-token"
        event={event}
        onClose={vi.fn()}
        onBooked={vi.fn()}
        open
        submitBooking={submitBooking}
      />,
    );

    const confirm = screen.getByRole('button', { name: 'Confirm booking' });
    fireEvent.click(confirm);
    fireEvent.click(confirm);

    expect(submitBooking).toHaveBeenCalledTimes(1);
    resolveBooking({
      id: 'booking-1',
      eventId: event.id,
      userId: 'user-1',
      tickets: 1,
      unitPrice: '1499.00',
      totalPrice: '1499.00',
      status: 'CONFIRMED',
      bookedAt: '2026-12-13T10:00:00.000Z',
      cancelledAt: null,
      event,
    });
    await waitFor(() =>
      expect(screen.getByText('Booking confirmed')).toBeInTheDocument(),
    );
  });

  it('shows insufficient inventory errors and preserves quantity', async () => {
    const user = userEvent.setup();
    const submitBooking = vi.fn(async () => {
      throw {
        status: 409,
        message: 'Insufficient available seats',
      };
    });

    render(
      <BookingDialog
        accessToken="fixture-token"
        event={event}
        onClose={vi.fn()}
        onBooked={vi.fn()}
        open
        submitBooking={submitBooking}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Increase quantity' }));
    await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Only 3 seats remain',
    );
    expect(screen.getByLabelText('Ticket quantity')).toHaveValue(2);
  });

  it('invalidates an authenticated 401 and preserves the dialog quantity', async () => {
    const user = userEvent.setup();
    const handleAuthenticatedRequestFailure = vi.fn();
    const submitBooking = vi.fn(async () => {
      throw {
        status: 401,
        message: 'Unauthorized',
      };
    });

    render(
      <BookingDialog
        accessToken="fixture-token"
        event={event}
        handleAuthenticatedRequestFailure={handleAuthenticatedRequestFailure}
        onClose={vi.fn()}
        onBooked={vi.fn()}
        open
        submitBooking={submitBooking}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

    await waitFor(() =>
      expect(handleAuthenticatedRequestFailure).toHaveBeenCalledWith(
        expect.objectContaining({ status: 401 }),
      ),
    );
    expect(screen.getByLabelText('Ticket quantity')).toHaveValue(1);
  });
});
