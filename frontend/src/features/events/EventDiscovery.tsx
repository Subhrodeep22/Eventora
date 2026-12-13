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
    <article className="group min-w-0 overflow-hidden border border-border bg-card transition-transform duration-200 hover:-translate-y-1">
      <div className="aspect-[16/10] overflow-hidden bg-muted">
        <img
          alt=""
          className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          src={category.image}
        />
      </div>
      <div className="p-5">
        <p className="mb-3 text-xs font-bold uppercase text-primary">
          {category.label}
        </p>
        <h3 className="font-display text-xl font-semibold leading-tight text-[#171717]">
          {event.name}
        </h3>
        <p className="mt-3 text-sm leading-6 text-[#5a5a57]">
          {formatEventDate(event.startsAt)} · {formatEventTime(event.startsAt)}
        </p>
        <p className="mt-1 text-sm leading-6 text-[#5a5a57]">{event.venue}</p>

        <div className="mt-5 flex items-end justify-between gap-4 border-t border-border pt-4">
          <div>
            <p className="font-display text-lg font-semibold text-[#171717]">
              {formatInr(event.ticketPrice)}
            </p>
            <p
              className={`mt-1 text-xs font-semibold ${soldOut ? 'text-destructive' : 'text-[#18764b]'}`}
            >
              {soldOut
                ? 'Sold out'
                : `${event.seatsAvailable} seat${event.seatsAvailable === 1 ? '' : 's'} available`}
            </p>
          </div>
          <Button className="h-11 shrink-0" disabled={soldOut} type="button">
            Book now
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
      <section className="relative mb-8 min-h-[220px] overflow-hidden bg-[#171717] sm:min-h-[260px]">
        <img
          alt="A live event crowd"
          className="absolute inset-0 size-full object-cover object-[center_56%]"
          src="/eventora-live.jpg"
        />
        <div className="absolute inset-0 bg-black/50" />
        <div className="relative flex min-h-[220px] items-end p-6 sm:min-h-[260px] sm:p-9">
          <div>
            <h1 className="font-display text-4xl font-semibold leading-[1.02] text-white sm:text-5xl lg:text-6xl">
              Life happens live.
            </h1>
            <p className="mt-3 max-w-[42ch] text-base leading-7 text-white/85 sm:text-lg">
              Discover experiences worth showing up for.
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="upcoming-events-heading">
        <div className="mb-5 flex items-end justify-between gap-4">
          <h2
            className="font-display text-2xl font-semibold text-[#171717] sm:text-3xl"
            id="upcoming-events-heading"
          >
            Upcoming events
          </h2>
        </div>

        {isLoading && (
          <p
            role="status"
            aria-label="Loading events"
            className="py-12 text-sm text-[#5a5a57]"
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
          <p className="border-y border-border py-12 text-sm text-[#5a5a57]">
            No upcoming events
          </p>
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
