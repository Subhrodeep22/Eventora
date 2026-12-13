import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import {
  Armchair,
  CalendarDays,
  CircleSlash,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  TicketPlus,
  Trash2,
} from 'lucide-react';

import { useAuth } from '@/features/auth/auth.context';
import { ApiError } from '@/lib/api-client';
import { getUpcomingEvents } from './events.api';
import type { EventSummary } from './event.types';
import { EventFormDialog } from './EventFormDialog';
import { AddSeatsDialog } from './AddSeatsDialog';
import { DeleteEventDialog } from './DeleteEventDialog';

const categoryLabels: Record<EventSummary['category'], string> = {
  CONCERT: 'Concert',
  CONFERENCE: 'Conference',
  SPORTS: 'Sports',
  THEATRE: 'Theatre',
  OTHER: 'Other',
};

function formatPrice(value: number | string): string {
  const amount = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(amount)) return String(value);

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(value: string): { date: string; time: string } {
  const date = new Date(value);
  return {
    date: new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date),
    time: new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date),
  };
}

function SummaryCard({
  label,
  value,
  testId,
  icon,
}: {
  label: string;
  value: number;
  testId: string;
  icon: ReactNode;
}) {
  return (
    <section
      className="flex min-h-28 items-center justify-between border border-border bg-card px-5 py-4"
      data-testid={testId}
    >
      <div>
        <p className="text-xs font-bold uppercase text-muted-foreground">
          {label}
        </p>
        <p className="mt-2 font-display text-3xl font-bold text-foreground">
          {value.toLocaleString('en-IN')}
        </p>
      </div>
      <span className="grid size-10 place-items-center bg-accent text-accent-foreground">
        {icon}
      </span>
    </section>
  );
}

function LoadingSkeleton() {
  return (
    <div
      aria-label="Loading event management"
      className="space-y-5"
      role="status"
    >
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            className="h-28 animate-pulse border border-border bg-muted"
            key={item}
          />
        ))}
      </div>
      <div className="border border-border bg-card">
        <div className="h-14 animate-pulse border-b border-border bg-muted" />
        {[0, 1, 2, 3].map((item) => (
          <div
            className="h-20 animate-pulse border-b border-border bg-card last:border-b-0"
            key={item}
          />
        ))}
      </div>
    </div>
  );
}

export function EventManagement() {
  const { accessToken, handleAuthenticatedRequestFailure } = useAuth();
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [formDialog, setFormDialog] = useState<
    { mode: 'create' } | { mode: 'edit'; event: EventSummary } | null
  >(null);
  const [inventoryDialog, setInventoryDialog] = useState<EventSummary | null>(
    null,
  );
  const [deleteDialog, setDeleteDialog] = useState<EventSummary | null>(null);

  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      setError('An authenticated session is required.');
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    getUpcomingEvents(accessToken)
      .then((nextEvents) => {
        if (!cancelled) setEvents(nextEvents);
      })
      .catch((requestError: unknown) => {
        if (cancelled) return;
        if (requestError instanceof ApiError) {
          handleAuthenticatedRequestFailure(requestError);
        }
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'Unable to load events.',
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, handleAuthenticatedRequestFailure, reloadKey]);

  const filteredEvents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return events;

    return events.filter((event) =>
      [
        event.name,
        event.eventCode,
        event.venue,
        categoryLabels[event.category],
      ].some((value) => value.toLowerCase().includes(query)),
    );
  }, [events, searchQuery]);

  const upcomingCount = events.length;
  const availableSeats = events.reduce(
    (total, event) => total + event.seatsAvailable,
    0,
  );
  const soldOutCount = events.filter(
    (event) => event.seatsAvailable === 0,
  ).length;

  return (
    <main className="mx-auto w-full max-w-[1280px] px-5 py-8 sm:px-8 sm:py-10">
      <div className="flex flex-col gap-5 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase text-primary">
            Administration
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold text-foreground sm:text-4xl">
            Manage events
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Review upcoming active events and prepare catalogue changes.
          </p>
        </div>
        <button
          aria-label="Create event"
          className="inline-flex h-11 items-center justify-center gap-2 border border-primary bg-primary px-4 text-sm font-bold text-primary-foreground"
          onClick={() => setFormDialog({ mode: 'create' })}
          type="button"
        >
          <Plus aria-hidden="true" />
          Create event
        </button>
      </div>

      {loading ? (
        <div className="mt-6">
          <LoadingSkeleton />
        </div>
      ) : error ? (
        <div
          className="mt-6 border border-border bg-card px-5 py-12 text-center"
          role="alert"
        >
          <p className="font-display text-lg font-bold text-foreground">
            Unable to load events
          </p>
          <p className="mt-2 text-sm text-muted-foreground">{error}</p>
          <button
            className="mx-auto mt-5 inline-flex h-10 items-center gap-2 border border-primary px-4 text-sm font-bold text-primary"
            onClick={() => setReloadKey((key) => key + 1)}
            type="button"
          >
            <RefreshCw aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <SummaryCard
              icon={<CalendarDays aria-hidden="true" />}
              label="Upcoming events"
              testId="summary-upcoming"
              value={upcomingCount}
            />
            <SummaryCard
              icon={<Armchair aria-hidden="true" />}
              label="Available seats"
              testId="summary-seats"
              value={availableSeats}
            />
            <SummaryCard
              icon={<CircleSlash aria-hidden="true" />}
              label="Sold out"
              testId="summary-sold-out"
              value={soldOutCount}
            />
          </div>

          <section className="mt-6 border border-border bg-card">
            <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-foreground">
                  Event catalogue
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Showing upcoming active events only
                </p>
              </div>
              <label className="relative block sm:w-72">
                <span className="sr-only">Search events</span>
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  aria-label="Search events"
                  className="h-11 w-full border border-input bg-background pl-10 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring"
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search name, code, venue..."
                  type="search"
                  value={searchQuery}
                />
              </label>
            </div>

            {filteredEvents.length === 0 ? (
              <div className="px-5 py-14 text-center">
                <p className="font-display text-lg font-bold text-foreground">
                  {events.length === 0
                    ? 'No upcoming events'
                    : 'No matching events'}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {events.length === 0
                    ? 'There are no active events scheduled in the future.'
                    : 'Try a different event name, code, venue or category.'}
                </p>
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                        <th className="px-4 py-3 font-bold">Event</th>
                        <th className="px-3 py-3 font-bold">Category</th>
                        <th className="px-3 py-3 font-bold">Venue</th>
                        <th className="px-3 py-3 font-bold">Date & time</th>
                        <th className="px-3 py-3 font-bold">Ticket price</th>
                        <th className="px-3 py-3 font-bold">Available seats</th>
                        <th className="px-3 py-3 font-bold">Status</th>
                        <th className="px-4 py-3 text-right font-bold">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEvents.map((event) => {
                        const date = formatDate(event.startsAt);
                        const soldOut = event.seatsAvailable === 0;
                        return (
                          <tr
                            className="border-b border-border last:border-b-0 hover:bg-muted/30"
                            key={event.id}
                          >
                            <td className="min-w-44 px-4 py-4">
                              <p className="font-semibold text-foreground">
                                {event.name}
                              </p>
                              <p className="mt-1 text-xs font-bold text-muted-foreground">
                                {event.eventCode}
                              </p>
                            </td>
                            <td className="px-3 py-4 text-sm text-foreground">
                              {categoryLabels[event.category]}
                            </td>
                            <td className="px-3 py-4 text-sm text-foreground">
                              {event.venue}
                            </td>
                            <td className="px-3 py-4 text-sm text-foreground">
                              <p>{date.date}</p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {date.time}
                              </p>
                            </td>
                            <td className="px-3 py-4 text-sm font-semibold text-foreground">
                              {formatPrice(event.ticketPrice)}
                            </td>
                            <td className="px-3 py-4 text-sm text-foreground">
                              {event.seatsAvailable}
                            </td>
                            <td className="px-3 py-4">
                              <span
                                className={`inline-flex border px-2 py-1 text-xs font-bold ${
                                  soldOut
                                    ? 'border-destructive/40 bg-destructive/10 text-destructive'
                                    : 'border-success/40 bg-success/10 text-success'
                                }`}
                              >
                                {soldOut ? 'Sold out' : 'Available'}
                              </span>
                            </td>
                            <td className="px-4 py-4">
                              <div className="flex justify-end gap-1.5">
                                <button
                                  aria-label={`Edit ${event.name}`}
                                  className="grid size-9 place-items-center border border-border text-foreground hover:border-primary hover:text-primary"
                                  onClick={() =>
                                    setFormDialog({ mode: 'edit', event })
                                  }
                                  title="Edit event"
                                  type="button"
                                >
                                  <Pencil aria-hidden="true" />
                                </button>
                                <button
                                  aria-label={`Add seats to ${event.name}`}
                                  className="grid size-9 place-items-center border border-border text-foreground hover:border-primary hover:text-primary"
                                  onClick={() => setInventoryDialog(event)}
                                  title="Add seats"
                                  type="button"
                                >
                                  <TicketPlus aria-hidden="true" />
                                </button>
                                <button
                                  aria-label={`Delete ${event.name}`}
                                  className="grid size-9 place-items-center border border-border text-destructive hover:border-destructive"
                                  onClick={() => setDeleteDialog(event)}
                                  title="Delete event"
                                  type="button"
                                >
                                  <Trash2 aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="divide-y divide-border md:hidden">
                  {filteredEvents.map((event) => {
                    const date = formatDate(event.startsAt);
                    const soldOut = event.seatsAvailable === 0;
                    return (
                      <article className="p-4" key={event.id}>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-display font-bold text-foreground">
                              {event.name}
                            </p>
                            <p className="mt-1 text-xs font-bold text-muted-foreground">
                              {event.eventCode}
                            </p>
                          </div>
                          <span
                            className={`border px-2 py-1 text-xs font-bold ${soldOut ? 'border-destructive/40 text-destructive' : 'border-success/40 text-success'}`}
                          >
                            {soldOut ? 'Sold out' : 'Available'}
                          </span>
                        </div>
                        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                          <div>
                            <dt className="text-xs text-muted-foreground">
                              Category
                            </dt>
                            <dd className="mt-1 text-foreground">
                              {categoryLabels[event.category]}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-muted-foreground">
                              Venue
                            </dt>
                            <dd className="mt-1 text-foreground">
                              {event.venue}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-muted-foreground">
                              Date & time
                            </dt>
                            <dd className="mt-1 text-foreground">
                              {date.date}, {date.time}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-muted-foreground">
                              Ticket price
                            </dt>
                            <dd className="mt-1 font-semibold text-foreground">
                              {formatPrice(event.ticketPrice)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-muted-foreground">
                              Available seats
                            </dt>
                            <dd className="mt-1 text-foreground">
                              {event.seatsAvailable}
                            </dd>
                          </div>
                        </dl>
                        <div className="mt-4 flex gap-2">
                          <button
                            aria-label={`Edit ${event.name}`}
                            className="grid size-9 place-items-center border border-border text-foreground hover:border-primary hover:text-primary"
                            onClick={() =>
                              setFormDialog({ mode: 'edit', event })
                            }
                            title="Edit event"
                            type="button"
                          >
                            <Pencil aria-hidden="true" />
                          </button>
                          <button
                            aria-label={`Add seats to ${event.name}`}
                            className="grid size-9 place-items-center border border-border text-foreground hover:border-primary hover:text-primary"
                            onClick={() => setInventoryDialog(event)}
                            title="Add seats"
                            type="button"
                          >
                            <TicketPlus aria-hidden="true" />
                          </button>
                          <button
                            aria-label={`Delete ${event.name}`}
                            className="grid size-9 place-items-center border border-border text-destructive hover:border-destructive"
                            onClick={() => setDeleteDialog(event)}
                            title="Delete event"
                            type="button"
                          >
                            <Trash2 aria-hidden="true" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        </>
      )}

      {inventoryDialog && (
        <AddSeatsDialog
          event={inventoryDialog}
          onClose={() => setInventoryDialog(null)}
          onSuccess={(updatedEvent) => {
            setInventoryDialog(null);
            setReloadKey((key) => key + 1);
            toast.success(
              `${updatedEvent.name} now has ${updatedEvent.seatsAvailable} available seats.`,
            );
          }}
        />
      )}

      {deleteDialog && (
        <DeleteEventDialog
          event={deleteDialog}
          onClose={() => setDeleteDialog(null)}
          onSuccess={(deletedEvent) => {
            setDeleteDialog(null);
            setReloadKey((key) => key + 1);
            toast.success(`Event "${deletedEvent.name}" deleted.`);
          }}
        />
      )}

      {formDialog && (
        <EventFormDialog
          event={formDialog.mode === 'edit' ? formDialog.event : undefined}
          mode={formDialog.mode}
          onClose={() => setFormDialog(null)}
          onSuccess={(savedEvent) => {
            setFormDialog(null);
            setReloadKey((key) => key + 1);
            toast.success(
              formDialog.mode === 'create'
                ? `Event "${savedEvent.name}" created.`
                : `Event "${savedEvent.name}" updated.`,
            );
          }}
        />
      )}
    </main>
  );
}
