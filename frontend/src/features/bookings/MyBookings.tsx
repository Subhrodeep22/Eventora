import { CalendarDays, MapPin, Ticket } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth.context';
import type { BookingWithEvent } from './bookings.types';
import { getMyBookings } from './bookings.api';
import { CancellationDialog } from './CancellationDialog';

const categoryImages: Record<string, string> = {
  CONCERT: '/event-demo-001.jpg',
  CONFERENCE: '/event-demo-007.jpg',
  SPORTS: '/event-demo-004.jpg',
  THEATRE: '/event-demo-009.jpg',
  OTHER: '/event-demo-011.jpg',
};

type BookingFilter = 'ALL' | 'CONFIRMED' | 'CANCELLED';

function formatInr(value: number | string): string {
  const amount = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(amount)) return 'Price unavailable';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Time unavailable';
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function canCancel(booking: BookingWithEvent): boolean {
  const startsAt = new Date(booking.event.startsAt);
  return (
    booking.status === 'CONFIRMED' &&
    !Number.isNaN(startsAt.getTime()) &&
    startsAt > new Date()
  );
}

export function MyBookings() {
  const { accessToken, handleAuthenticatedRequestFailure } = useAuth();
  const [bookings, setBookings] = useState<BookingWithEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [filter, setFilter] = useState<BookingFilter>('ALL');
  const [selectedBooking, setSelectedBooking] =
    useState<BookingWithEvent | null>(null);

  useEffect(() => {
    let active = true;

    async function loadBookings() {
      if (!accessToken) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError(null);
      try {
        const response = await getMyBookings(accessToken);
        if (active) setBookings(response);
      } catch (caught) {
        if (active) {
          setError(
            caught instanceof Error
              ? caught.message
              : 'Unable to load your bookings.',
          );
          handleAuthenticatedRequestFailure(caught);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadBookings();
    return () => {
      active = false;
    };
  }, [accessToken, handleAuthenticatedRequestFailure, retryKey]);

  const filteredBookings = bookings.filter((booking) =>
    filter === 'ALL' ? true : booking.status === filter,
  );

  function handleCancelled(cancelled: BookingWithEvent) {
    setBookings((current) =>
      current.map((booking) =>
        booking.id === cancelled.id ? cancelled : booking,
      ),
    );
    setSelectedBooking(null);
  }

  return (
    <div className="min-w-0">
      <header className="mb-7 border-b border-border pb-5">
        <p className="text-xs font-bold uppercase text-primary">Your plans</p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-foreground sm:text-4xl">
          My Bookings
        </h1>
      </header>

      <div
        aria-label="Booking status filters"
        className="mb-6 flex gap-2 overflow-x-auto"
        role="tablist"
      >
        {(['ALL', 'CONFIRMED', 'CANCELLED'] as BookingFilter[]).map(
          (status) => (
            <button
              aria-selected={filter === status}
              className={`h-10 shrink-0 border px-4 text-sm font-semibold transition ${filter === status ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground hover:border-primary/60 hover:text-foreground'}`}
              key={status}
              onClick={() => setFilter(status)}
              role="tab"
              type="button"
            >
              {status === 'ALL'
                ? 'All bookings'
                : status === 'CONFIRMED'
                  ? 'Confirmed'
                  : 'Cancelled'}
            </button>
          ),
        )}
      </div>

      {isLoading && (
        <div
          className="grid gap-5 md:grid-cols-2"
          aria-label="Loading bookings"
        >
          {[1, 2].map((item) => (
            <div
              className="min-h-72 animate-pulse border border-border bg-card"
              key={item}
              role="status"
            >
              <div className="h-36 bg-muted" />
              <div className="space-y-3 p-5">
                <div className="h-5 w-2/3 bg-muted" />
                <div className="h-4 w-1/2 bg-muted" />
                <div className="h-10 w-full bg-muted" />
              </div>
            </div>
          ))}
        </div>
      )}

      {error && !isLoading && (
        <div
          className="flex items-center justify-between gap-4 border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          <span>{error}</span>
          <Button
            onClick={() => setRetryKey((key) => key + 1)}
            size="sm"
            type="button"
            variant="outline"
          >
            Retry
          </Button>
        </div>
      )}

      {!isLoading && !error && filteredBookings.length === 0 && (
        <div className="grid min-h-72 place-items-center border-y border-border bg-card/40 px-5 text-center">
          <div>
            <span className="mx-auto grid size-12 place-items-center rounded-full border border-border bg-card text-primary">
              <Ticket aria-hidden="true" className="size-5" />
            </span>
            <p className="mt-4 font-display text-xl font-semibold text-foreground">
              {filter === 'ALL'
                ? 'No bookings yet'
                : `No ${filter.toLowerCase()} bookings`}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Explore upcoming events to make a new plan.
            </p>
          </div>
        </div>
      )}

      {!isLoading && !error && filteredBookings.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-2">
          {filteredBookings.map((booking) => {
            const cancelled = booking.status === 'CANCELLED';
            const cancelledByOrganizer =
              cancelled && booking.event.deletedAt !== null;
            const image =
              categoryImages[booking.event.category] ?? categoryImages.OTHER;

            return (
              <article
                className="group overflow-hidden border border-border bg-card shadow-[0_12px_32px_rgba(0,0,0,0.08)]"
                key={booking.id}
              >
                <div className="grid min-h-44 grid-cols-[138px_1fr] sm:grid-cols-[180px_1fr]">
                  <div className="relative overflow-hidden bg-muted">
                    <img
                      alt=""
                      className="size-full object-cover"
                      src={image}
                    />
                    <span
                      className={`absolute left-3 top-3 border px-2 py-1 text-[0.68rem] font-bold uppercase ${cancelled ? 'border-border bg-card text-muted-foreground' : 'border-white/20 bg-[#171717]/88 text-white'}`}
                    >
                      {cancelled ? 'Cancelled' : 'Confirmed'}
                    </span>
                  </div>

                  <div className="min-w-0 p-4 sm:p-5">
                    <p className="text-xs font-bold uppercase text-primary">
                      {booking.event.category}
                    </p>
                    <h2 className="mt-1 font-display text-xl font-semibold leading-tight text-card-foreground">
                      {booking.event.name}
                    </h2>
                    <div className="mt-3 flex gap-2 text-sm text-muted-foreground">
                      <CalendarDays
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-primary"
                      />
                      <p>
                        {formatDate(booking.event.startsAt)} ·{' '}
                        {formatTime(booking.event.startsAt)}
                      </p>
                    </div>
                    <div className="mt-2 flex gap-2 text-sm text-muted-foreground">
                      <MapPin
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-primary"
                      />
                      <p className="truncate">{booking.event.venue}</p>
                    </div>
                    {cancelledByOrganizer && (
                      <p className="mt-3 border-l-2 border-primary pl-3 text-sm font-semibold text-foreground">
                        Event cancelled by organizer
                      </p>
                    )}
                  </div>
                </div>

                <div className="relative mx-4 border-t border-dashed border-border sm:mx-5">
                  <span className="absolute -left-5 top-1/2 size-5 -translate-y-1/2 rounded-full bg-background" />
                  <span className="absolute -right-5 top-1/2 size-5 -translate-y-1/2 rounded-full bg-background" />
                </div>

                <div className="p-4 sm:p-5">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-muted-foreground">Tickets</p>
                      <p className="mt-1 font-semibold text-foreground">
                        {booking.tickets}{' '}
                        {booking.tickets === 1 ? 'ticket' : 'tickets'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-muted-foreground">Booking total</p>
                      <p className="mt-1 font-display text-lg font-semibold text-foreground">
                        {formatInr(booking.totalPrice)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Unit price</p>
                      <p className="mt-1 font-semibold text-foreground">
                        {formatInr(booking.unitPrice)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-muted-foreground">Booked on</p>
                      <p className="mt-1 font-semibold text-foreground">
                        {formatDate(booking.bookedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-end justify-between gap-3 border-t border-border pt-4">
                    <div>
                      <p className="text-xs uppercase text-muted-foreground">
                        Booking reference
                      </p>
                      <p className="mt-1 font-mono text-xs font-semibold text-foreground">
                        {booking.id}
                      </p>
                      <p className="mt-1 text-xs font-bold text-muted-foreground">
                        BOOKING-{booking.status}
                      </p>
                    </div>
                    {canCancel(booking) && (
                      <Button
                        onClick={() => setSelectedBooking(booking)}
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        Cancel booking
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedBooking && (
        <CancellationDialog
          accessToken={accessToken ?? ''}
          booking={selectedBooking}
          handleAuthenticatedRequestFailure={handleAuthenticatedRequestFailure}
          onCancelled={handleCancelled}
          onClose={() => setSelectedBooking(null)}
          open
        />
      )}
    </div>
  );
}
