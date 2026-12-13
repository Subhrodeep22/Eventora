import {
  ArrowUpRight,
  CalendarDays,
  Building2,
  Grid2X2,
  MapPin,
  Music2,
  Search,
  SlidersHorizontal,
  Theater,
  Ticket,
  Trophy,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth.context';
import { getUpcomingEvents, searchUpcomingEvents } from './events.api';
import { BookingDialog } from '@/features/bookings/BookingDialog';
import type {
  EventCategory,
  EventSearchFilters,
  EventSummary,
} from './event.types';

const demoEventImages: Record<string, string> = {
  'DEMO-EVT-001': '/event-demo-001.jpg',
  'DEMO-EVT-002': '/event-demo-002.jpg',
  'DEMO-EVT-003': '/event-demo-003.jpg',
  'DEMO-EVT-004': '/event-demo-004.jpg',
  'DEMO-EVT-005': '/event-demo-005.jpg',
  'DEMO-EVT-006': '/event-demo-006.jpg',
  'DEMO-EVT-007': '/event-demo-007.jpg',
  'DEMO-EVT-008': '/event-demo-008.jpg',
  'DEMO-EVT-009': '/event-demo-009.jpg',
  'DEMO-EVT-010': '/event-demo-010.jpg',
  'DEMO-EVT-011': '/event-demo-011.jpg',
  'DEMO-EVT-012': '/event-demo-012.jpg',
};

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

function EventCard({
  event,
  eventImage,
  onBook,
}: {
  event: EventSummary;
  eventImage: string;
  onBook: (event: EventSummary) => void;
}) {
  const category = categoryDetails[event.category] ?? categoryDetails.OTHER;
  const soldOut = event.seatsAvailable <= 0;

  return (
    <article className="group min-w-0 overflow-hidden rounded-[8px] border border-border bg-card shadow-[0_12px_32px_rgba(0,0,0,0.08)] transition duration-300 hover:-translate-y-1.5 hover:border-primary/50 hover:shadow-[0_18px_40px_rgba(0,0,0,0.16)]">
      <div className="relative aspect-[16/10] overflow-hidden bg-muted">
        <img
          alt=""
          className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.06]"
          src={eventImage}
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
          <Button
            className="h-11 shrink-0 font-bold"
            disabled={soldOut}
            onClick={() => onBook(event)}
            type="button"
          >
            {soldOut ? 'Sold out' : 'Book now'}
            {!soldOut && <ArrowUpRight aria-hidden="true" />}
          </Button>
        </div>
      </div>
    </article>
  );
}

const categoryOptions: Array<{
  value: EventCategory | undefined;
  label: string;
  icon: typeof Grid2X2;
}> = [
  { value: undefined, label: 'All events', icon: Grid2X2 },
  { value: 'CONCERT', label: 'Concerts', icon: Music2 },
  { value: 'SPORTS', label: 'Sports', icon: Trophy },
  { value: 'THEATRE', label: 'Theatre', icon: Theater },
  { value: 'CONFERENCE', label: 'Conferences', icon: Building2 },
  { value: 'OTHER', label: 'Other', icon: Ticket },
];

export function EventDiscovery() {
  const { accessToken, handleAuthenticatedRequestFailure } = useAuth();
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [selectedEvent, setSelectedEvent] = useState<EventSummary | null>(null);
  const [searchName, setSearchName] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filterError, setFilterError] = useState<string | null>(null);
  const [appliedFilters, setAppliedFilters] = useState<EventSearchFilters>({});
  const [filterDraft, setFilterDraft] = useState<EventSearchFilters>({});
  const requestSequence = useRef(0);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setAppliedFilters((current) => {
        const nextName = searchName.trim();
        if ((current.name ?? '') === nextName) return current;
        return { ...current, name: nextName || undefined };
      });
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchName]);

  useEffect(() => {
    let active = true;
    const sequence = ++requestSequence.current;
    const controller = new AbortController();

    async function loadEvents() {
      if (!accessToken) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const hasFilters = Object.values(appliedFilters).some((value) =>
          typeof value === 'number'
            ? Number.isFinite(value)
            : Boolean(typeof value === 'string' ? value.trim() : value),
        );
        const response = hasFilters
          ? await searchUpcomingEvents(
              accessToken,
              appliedFilters,
              controller.signal,
            )
          : await getUpcomingEvents(accessToken);

        if (active && sequence === requestSequence.current) {
          setEvents(response);
        }
      } catch (caught) {
        if (
          active &&
          sequence === requestSequence.current &&
          !(caught instanceof DOMException && caught.name === 'AbortError')
        ) {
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
        if (active && sequence === requestSequence.current) {
          setIsLoading(false);
        }
      }
    }

    void loadEvents();
    return () => {
      active = false;
      controller.abort();
    };
  }, [
    accessToken,
    appliedFilters,
    handleAuthenticatedRequestFailure,
    retryKey,
  ]);

  const activeFilterCount = Object.values(appliedFilters).filter((value) =>
    typeof value === 'number'
      ? Number.isFinite(value)
      : Boolean(typeof value === 'string' ? value.trim() : value),
  ).length;

  function selectCategory(category: EventCategory | undefined) {
    setAppliedFilters((current) => ({
      ...current,
      category,
    }));
  }

  function openFilters() {
    setFilterDraft({ ...appliedFilters });
    setFilterError(null);
    setFiltersOpen(true);
  }

  function applyFilters() {
    const startDate = filterDraft.startDate?.trim();
    const endDate = filterDraft.endDate?.trim();
    const minPrice = filterDraft.minPrice;
    const maxPrice = filterDraft.maxPrice;

    if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
      setFilterError('Start date cannot be later than end date.');
      return;
    }
    if (
      minPrice !== undefined &&
      maxPrice !== undefined &&
      minPrice > maxPrice
    ) {
      setFilterError('Minimum price cannot exceed maximum price.');
      return;
    }

    setFilterError(null);
    setAppliedFilters((current) => ({
      ...current,
      venue: filterDraft.venue?.trim() || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      minPrice,
      maxPrice,
    }));
    setFiltersOpen(false);
  }

  function handleBooked() {
    setSelectedEvent(null);
    setRetryKey((key) => key + 1);
  }

  function clearAll() {
    setSearchName('');
    setFilterDraft({});
    setFilterError(null);
    setAppliedFilters({});
    setFiltersOpen(false);
  }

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

      <section className="mb-6" aria-label="Event search">
        <div className="border border-border bg-card p-3 shadow-[0_10px_30px_rgba(0,0,0,0.07)] sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Search events</span>
              <Search
                aria-hidden="true"
                className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
              />
              <input
                aria-label="Search events"
                className="h-12 w-full border border-input bg-background pl-11 pr-3 text-foreground outline-none transition placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20"
                onChange={(event) => setSearchName(event.target.value)}
                placeholder="Search by event name"
                type="search"
                value={searchName}
              />
            </label>
            <Button
              aria-expanded={filtersOpen}
              className="h-12 shrink-0"
              onClick={openFilters}
              type="button"
              variant="outline"
            >
              <SlidersHorizontal aria-hidden="true" />
              Filters
              {activeFilterCount > 0 && (
                <span className="grid size-5 place-items-center rounded-full bg-primary text-xs text-primary-foreground">
                  {activeFilterCount}
                </span>
              )}
            </Button>
          </div>

          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {categoryOptions.map((option) => {
              const Icon = option.icon;
              const selected = appliedFilters.category === option.value;
              return (
                <button
                  aria-pressed={selected}
                  className={`flex h-10 shrink-0 items-center gap-2 border px-3 text-sm font-semibold transition ${selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-muted-foreground hover:border-primary/60 hover:text-foreground'}`}
                  key={option.label}
                  onClick={() => selectCategory(option.value)}
                  type="button"
                >
                  <Icon aria-hidden="true" className="size-4" />
                  {option.label}
                </button>
              );
            })}
            {activeFilterCount > 0 && (
              <button
                className="h-10 shrink-0 px-3 text-sm font-semibold text-muted-foreground hover:text-foreground"
                onClick={clearAll}
                type="button"
              >
                Clear all
              </button>
            )}
          </div>

          {filtersOpen && (
            <div
              className="mt-3 border-t border-border pt-4"
              role="dialog"
              aria-label="Event filters"
            >
              {filterError && (
                <div
                  className="mb-3 border-l-2 border-destructive bg-destructive/5 px-3 py-2 text-sm text-destructive"
                  role="alert"
                >
                  {filterError}
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-sm font-semibold text-foreground">
                  Venue
                  <input
                    className="mt-2 h-10 w-full border border-input bg-background px-3 font-normal text-foreground outline-none focus:border-ring"
                    onChange={(event) =>
                      setFilterDraft((current) => ({
                        ...current,
                        venue: event.target.value,
                      }))
                    }
                    value={filterDraft.venue ?? ''}
                  />
                </label>
                <label className="text-sm font-semibold text-foreground">
                  Start date
                  <input
                    className="mt-2 h-10 w-full border border-input bg-background px-3 font-normal text-foreground outline-none focus:border-ring"
                    onChange={(event) =>
                      setFilterDraft((current) => ({
                        ...current,
                        startDate: event.target.value,
                      }))
                    }
                    type="date"
                    value={filterDraft.startDate ?? ''}
                  />
                </label>
                <label className="text-sm font-semibold text-foreground">
                  End date
                  <input
                    className="mt-2 h-10 w-full border border-input bg-background px-3 font-normal text-foreground outline-none focus:border-ring"
                    onChange={(event) =>
                      setFilterDraft((current) => ({
                        ...current,
                        endDate: event.target.value,
                      }))
                    }
                    type="date"
                    value={filterDraft.endDate ?? ''}
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-sm font-semibold text-foreground">
                    Minimum price
                    <input
                      className="mt-2 h-10 w-full border border-input bg-background px-3 font-normal text-foreground outline-none focus:border-ring"
                      min="0"
                      onChange={(event) =>
                        setFilterDraft((current) => ({
                          ...current,
                          minPrice:
                            event.target.value === ''
                              ? undefined
                              : Number(event.target.value),
                        }))
                      }
                      type="number"
                      value={filterDraft.minPrice ?? ''}
                    />
                  </label>
                  <label className="text-sm font-semibold text-foreground">
                    Maximum price
                    <input
                      className="mt-2 h-10 w-full border border-input bg-background px-3 font-normal text-foreground outline-none focus:border-ring"
                      min="0"
                      onChange={(event) =>
                        setFilterDraft((current) => ({
                          ...current,
                          maxPrice:
                            event.target.value === ''
                              ? undefined
                              : Number(event.target.value),
                        }))
                      }
                      type="number"
                      value={filterDraft.maxPrice ?? ''}
                    />
                  </label>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3">
                <button
                  className="h-10 px-1 text-sm font-semibold text-muted-foreground hover:text-foreground"
                  onClick={clearAll}
                  type="button"
                >
                  Clear all
                </button>
                <div className="flex gap-2">
                  <Button
                    onClick={() => setFiltersOpen(false)}
                    type="button"
                    variant="outline"
                  >
                    Close
                  </Button>
                  <Button onClick={applyFilters} type="button">
                    Apply filters
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="upcoming-events-heading">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <h2
              className="font-display text-2xl font-semibold text-foreground sm:text-3xl"
              id="upcoming-events-heading"
            >
              {activeFilterCount > 0 ? 'Search results' : 'Upcoming events'}
            </h2>
            {!isLoading && !error && (
              <p className="mt-1 text-sm text-muted-foreground">
                {events.length} {events.length === 1 ? 'event' : 'events'} found
              </p>
            )}
          </div>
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

        {!isLoading && !error && events.length === 0 && (
          <div className="grid min-h-56 place-items-center border-y border-border bg-card/40 px-5 text-center">
            <div>
              <span className="mx-auto grid size-12 place-items-center rounded-full border border-border bg-card text-primary">
                <Ticket aria-hidden="true" className="size-5" />
              </span>
              <p className="mt-4 font-display text-xl font-semibold text-foreground">
                {activeFilterCount > 0
                  ? 'No events found'
                  : 'No upcoming events'}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {activeFilterCount > 0
                  ? 'Try a broader search or remove a filter.'
                  : 'New nights and gatherings are added regularly.'}
              </p>
              {activeFilterCount > 0 && (
                <Button
                  className="mt-5"
                  onClick={clearAll}
                  type="button"
                  variant="outline"
                >
                  Reset search
                </Button>
              )}
            </div>
          </div>
        )}

        {!isLoading && !error && events.length > 0 && (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {events.map((event) => (
              <EventCard
                event={event}
                eventImage={
                  demoEventImages[event.eventCode] ??
                  categoryDetails[event.category]?.image ??
                  '/event-other.jpg'
                }
                key={event.id}
                onBook={setSelectedEvent}
              />
            ))}
          </div>
        )}
      </section>

      {selectedEvent && (
        <BookingDialog
          accessToken={accessToken ?? ''}
          event={selectedEvent}
          eventImage={
            demoEventImages[selectedEvent.eventCode] ??
            categoryDetails[selectedEvent.category]?.image ??
            '/event-other.jpg'
          }
          handleAuthenticatedRequestFailure={handleAuthenticatedRequestFailure}
          onBooked={handleBooked}
          onClose={() => setSelectedEvent(null)}
          open
        />
      )}
    </div>
  );
}
