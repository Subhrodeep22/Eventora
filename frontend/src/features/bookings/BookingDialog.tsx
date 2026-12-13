import { Minus, Plus, Ticket, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api-client';
import type { EventSummary } from '@/features/events/event.types';
import { bookEvent } from './bookings.api';
import type { BookingWithEvent, BookTicketsRequest } from './bookings.types';

interface BookingDialogProps {
  open: boolean;
  event: EventSummary;
  accessToken: string;
  eventImage?: string;
  onClose: () => void;
  onBooked: (booking: BookingWithEvent) => void;
  handleAuthenticatedRequestFailure?: (error: unknown) => void;
  submitBooking?: (
    accessToken: string,
    eventId: string,
    request: BookTicketsRequest,
  ) => Promise<BookingWithEvent>;
}

function formatInr(value: number | string): string {
  const amount = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(amount)) return 'Price unavailable';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatEventDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function BookingDialog({
  open,
  event,
  accessToken,
  eventImage,
  onClose,
  onBooked,
  handleAuthenticatedRequestFailure,
  submitBooking = bookEvent,
}: BookingDialogProps) {
  const [quantity, setQuantity] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<BookingWithEvent | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuantity(1);
    setError(null);
    setBooking(null);
  }, [open, event.id]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(keyEvent: KeyboardEvent) {
      if (keyEvent.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const unitPrice =
    typeof event.ticketPrice === 'string'
      ? Number(event.ticketPrice)
      : event.ticketPrice;
  const total = Number.isFinite(unitPrice) ? unitPrice * quantity : 0;

  async function confirmBooking() {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError(null);

    try {
      const confirmation = await submitBooking(accessToken, event.id, {
        tickets: quantity,
      });
      setBooking(confirmation);
      onBooked(confirmation);
      toast.success(
        `Booking confirmed for ${confirmation.tickets} ticket${confirmation.tickets === 1 ? '' : 's'}.`,
      );
    } catch (caught) {
      const status =
        caught instanceof ApiError
          ? caught.status
          : caught && typeof caught === 'object' && 'status' in caught
            ? Number(caught.status)
            : undefined;

      if (status === 401) {
        handleAuthenticatedRequestFailure?.(caught);
        setError('Your session has expired. Sign in again to continue.');
      } else if (status === 409) {
        setError(
          `Only ${event.seatsAvailable} seat${event.seatsAvailable === 1 ? '' : 's'} remain. Please adjust your quantity.`,
        );
      } else if (status === 400) {
        setError(caught.message || 'This event cannot be booked right now.');
      } else if (status === 404) {
        setError('This event is no longer available for booking.');
      } else if (status === 0) {
        setError(
          'Unable to reach Eventora. Check your connection and try again.',
        );
      } else {
        setError(
          caught instanceof Error
            ? caught.message
            : 'Booking could not be completed.',
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-end bg-black/65 p-0 backdrop-blur-[2px] sm:place-items-center sm:p-5"
      role="presentation"
      onMouseDown={(mouseEvent) => {
        if (mouseEvent.target === mouseEvent.currentTarget) onClose();
      }}
    >
      <section
        aria-label={`Book ${event.name}`}
        aria-modal="true"
        className="max-h-[92dvh] w-full overflow-y-auto border border-border bg-card text-card-foreground shadow-2xl sm:max-w-[620px] sm:rounded-[8px]"
        role="dialog"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <p className="font-display text-lg font-semibold">Book tickets</p>
          <button
            aria-label="Close booking dialog"
            className="grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        {booking ? (
          <div className="px-5 py-8 text-center sm:px-8">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-success/12 text-success">
              <Ticket aria-hidden="true" className="size-7" />
            </span>
            <h2 className="mt-5 font-display text-2xl font-semibold">
              Booking confirmed
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {booking.tickets} ticket{booking.tickets === 1 ? '' : 's'} for{' '}
              {event.name}
            </p>
            <p className="mt-4 font-display text-2xl font-semibold text-primary">
              {formatInr(booking.totalPrice)}
            </p>
            <div className="mt-7 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Button asChild variant="outline">
                <a href="/my-bookings">View My Bookings</a>
              </Button>
              <Button onClick={onClose} type="button">
                Done
              </Button>
            </div>
          </div>
        ) : (
          <div className="p-5 sm:p-6">
            <div className="grid gap-5 sm:grid-cols-[150px_1fr]">
              <div className="aspect-[16/10] overflow-hidden bg-muted sm:aspect-square">
                <img
                  alt=""
                  className="size-full object-cover"
                  src={eventImage ?? '/event-concert.jpg'}
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase text-primary">
                  {event.category}
                </p>
                <h2 className="mt-1 font-display text-2xl font-semibold leading-tight">
                  {event.name}
                </h2>
                <p className="mt-3 text-sm text-muted-foreground">
                  {event.venue}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {formatEventDate(event.startsAt)}
                </p>
              </div>
            </div>

            {error && (
              <div
                className="mt-5 border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-sm text-destructive"
                role="alert"
              >
                {error}
              </div>
            )}

            <div className="mt-6 grid gap-4 border-t border-border pt-5 sm:grid-cols-[1fr_220px]">
              <div>
                <p className="text-sm font-semibold">Ticket quantity</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {event.seatsAvailable} seats available
                </p>
                <div className="mt-3 flex h-12 w-full items-center border border-input bg-background sm:w-[180px]">
                  <button
                    aria-label="Decrease quantity"
                    className="grid size-12 place-items-center text-foreground disabled:text-muted-foreground"
                    disabled={quantity <= 1 || isSubmitting}
                    onClick={() =>
                      setQuantity((value) => Math.max(1, value - 1))
                    }
                    type="button"
                  >
                    <Minus aria-hidden="true" className="size-4" />
                  </button>
                  <input
                    aria-label="Ticket quantity"
                    className="h-full min-w-0 flex-1 border-x border-input bg-transparent text-center font-display font-semibold text-foreground outline-none"
                    max={event.seatsAvailable}
                    min={1}
                    readOnly
                    type="number"
                    value={quantity}
                  />
                  <button
                    aria-label="Increase quantity"
                    className="grid size-12 place-items-center text-foreground disabled:text-muted-foreground"
                    disabled={quantity >= event.seatsAvailable || isSubmitting}
                    onClick={() =>
                      setQuantity((value) =>
                        Math.min(event.seatsAvailable, value + 1),
                      )
                    }
                    type="button"
                  >
                    <Plus aria-hidden="true" className="size-4" />
                  </button>
                </div>
              </div>

              <div className="border border-border bg-muted/40 p-4">
                <p className="text-xs font-bold uppercase text-muted-foreground">
                  Booking summary
                </p>
                <div className="mt-3 flex items-center justify-between gap-3 text-sm">
                  <span>
                    {quantity} × {formatInr(event.ticketPrice)}
                  </span>
                  <strong className="font-display text-lg">
                    {formatInr(total)}
                  </strong>
                </div>
              </div>
            </div>

            <Button
              className="mt-5 h-12 w-full font-bold"
              disabled={isSubmitting || event.seatsAvailable <= 0}
              onClick={() => void confirmBooking()}
              type="button"
            >
              {isSubmitting ? 'Confirming...' : 'Confirm booking'}
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
