import { ArrowUpRight, CalendarDays, MapPin, Ticket } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth.context';
import { getUpcomingEvents } from './events.api';
import type { EventCategory, EventSummary } from './event.types';

const categoryDetails: Record<EventCategory, { label: string; image: string }> =
  {
    CONCERT: { label: 'Concert', image: '/event-concert.jpg' },
    CONFERENCE: { label: 'Conference', image: '/event-conference.jpg' },
    SPORTS: { label: 'Sports', image: '/event-sports.jpg' },
    THEATRE: { label: 'Theatre', image: '/event-theatre.jpg' },
    OTHER: { label: 'Experience', image: '/event-other.jpg' },
  };

function formatEventDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable';
  }
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function formatEventTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Time unavailable';
  }
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function formatInr(value: number | string): string {
  const amount = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(amount)) {
    return 'Price unavailable';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function EventCard({ event }: { event: EventSummary }) {
  const category = categoryDetails[event.category] ?? categoryDetails.OTHER;
  const soldOut = event.seatsAvailable <= 0;

  return (
    <article className="group min-w-0 overflow-hidden rounded-[8px] border border-border bg-card shadow-[0_12px_32px_rgba(0,0,0,0.08)] transition duration-300 hover:-translate-y-1.5 hover:border-primary/50 hover:shadow-[0_18px_40px_rgba(0,0,0,0.16)]">
      <div className="relative aspect-[16/10] overflow-hidden bg-muted">
        <img
          alt=""
          className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.06]"
          src={category.image}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent opacity-80" />
        <span className="absolute left-4 top-4 border border-white/20 bg-[#171717]/88 px-2.5 py-1 text-[0.68rem] font-bold uppercase text-white">
          {category.label}
        </span>
      </div>
      <div className="p-5">
        <h3 className="font-display text-xl font-semibold leading-tight text-card-foreground">
          {event.name}
        </h3>
        <div className="mt-4 flex gap-2 text-sm leading-5 text-muted-foreground">
          <CalendarDays
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-primary"
          />
          <p>
            {formatEventDate(event.startsAt)} ·{' '}
            {formatEventTime(event.startsAt)}
          </p>
        </div>
        <div className="mt-2 flex gap-2 text-sm leading-5 text-muted-foreground">
          <MapPin
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-primary"
          />
          <p>{event.venue}</p>
        </div>

        <div className="mt-5 flex items-end justify-between gap-4 border-t border-border pt-4">
          <div>
            <p className="font-display text-lg font-semibold text-card-foreground">
              {formatInr(event.ticketPrice)}
            </p>
            <p
              className={`mt-1 text-xs font-semibold ${soldOut ? 'text-destructive' : 'text-success'}`}
            >
              {soldOut
                ? 'Sold out'
                : `${event.seatsAvailable} seat${event.seatsAvailable === 1 ? '' : 's'} available`}
            </p>
          </div>
          <Button className="h-11 shrink-0" disabled={soldOut} type="button">
            {soldOut ? 'Sold out' : 'Book now'}
            {!soldOut && <ArrowUpRight aria-hidden="true" />}
          </Button>
        </div>
      </div>
    </article>
  );
}

export function EventDiscovery() {
  const { accessToken, handleAuthenticatedRequestFailure } = useAuth();
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadEvents() {
      if (!accessToken) {
        setIsLoading(false);
        return;
      }

      try {
        const response = await getUpcomingEvents(accessToken);
        if (active) {
          setEvents(response);
        }
      } catch (caught) {
        if (active) {
          setError(
            caught instanceof Error
              ? caught.message
              : caught && typeof caught === 'object' && 'message' in caught
                ? String(caught.message)
                : 'Unable to load upcoming events.',
          );
          handleAuthenticatedRequestFailure(caught);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadEvents();
    return () => {
      active = false;
    };
  }, [accessToken, handleAuthenticatedRequestFailure]);

  return (
    <div className="min-w-0">
      <section className="relative mb-8 min-h-[220px] overflow-hidden rounded-[8px] bg-[#171717] shadow-[0_16px_42px_rgba(0,0,0,0.14)] sm:min-h-[280px]">
        <img
          alt="A live event crowd"
          className="absolute inset-0 size-full object-cover object-[center_56%]"
          src="/eventora-live.jpg"
        />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(23,23,23,0.94)_0%,rgba(23,23,23,0.72)_48%,rgba(23,23,23,0.16)_100%)]" />
        <div className="relative flex min-h-[220px] items-end p-6 sm:min-h-[280px] sm:p-9 lg:p-12">
          <div>
            <p className="mb-3 text-xs font-bold uppercase text-primary">
              Life happens live.
            </p>
            <h1 className="max-w-[10ch] font-display text-4xl font-semibold leading-[0.98] text-white sm:text-5xl lg:text-[64px]">
              Less scrolling. More living.
            </h1>
            <p className="mt-4 max-w-[42ch] text-base leading-7 text-white/82 sm:text-lg">
              Discover experiences worth showing up for.
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="upcoming-events-heading">
        <div className="mb-5 flex items-end justify-between gap-4">
          <h2
            className="font-display text-2xl font-semibold text-foreground sm:text-3xl"
            id="upcoming-events-heading"
          >
            Upcoming events
          </h2>
        </div>

        {isLoading && (
          <p
            role="status"
            aria-label="Loading events"
            className="py-12 text-sm text-muted-foreground"
          >
            Loading events...
          </p>
        )}

        {error && !isLoading && (
          <div
            className="border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-sm text-destructive"
            role="alert"
          >
            {error}
          </div>
        )}

        {!isLoading && !error && events.length === 0 && (
          <div className="grid min-h-56 place-items-center border-y border-border bg-card/40 px-5 text-center">
            <div>
              <span className="mx-auto grid size-12 place-items-center rounded-full border border-border bg-card text-primary">
                <Ticket aria-hidden="true" className="size-5" />
              </span>
              <p className="mt-4 font-display text-xl font-semibold text-foreground">
                No upcoming events
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                New nights and gatherings are added regularly.
              </p>
            </div>
          </div>
        )}

        {!isLoading && !error && events.length > 0 && (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {events.map((event) => (
              <EventCard event={event} key={event.id} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
