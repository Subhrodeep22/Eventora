import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthContextValue } from '@/features/auth/auth.context';
import { ApiError } from '@/lib/api-client';
import type { EventSummary } from './event.types';
import { EventDiscovery } from './EventDiscovery';

const authState = vi.hoisted(() => ({
  value: null as AuthContextValue | null,
}));

vi.mock('@/features/auth/auth.context', () => ({
  useAuth: () => authState.value,
}));

vi.mock('./events.api', () => ({
  getUpcomingEvents: vi.fn(),
  searchUpcomingEvents: vi.fn(),
}));

import { getUpcomingEvents, searchUpcomingEvents } from './events.api';

const mockedGetUpcomingEvents = vi.mocked(getUpcomingEvents);
const mockedSearchUpcomingEvents = vi.mocked(searchUpcomingEvents);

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

function event(overrides: Partial<EventSummary> = {}): EventSummary {
  return {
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
    ...overrides,
  };
}

function renderPage() {
  authState.value = auth;
  return render(
    <MemoryRouter>
      <EventDiscovery />
    </MemoryRouter>,
  );
}

describe('event discovery homepage', () => {
  beforeEach(() => {
    mockedGetUpcomingEvents.mockReset();
    mockedSearchUpcomingEvents.mockReset();
    vi.mocked(auth.handleAuthenticatedRequestFailure).mockReset();
  });

  it('renders the compact discovery hero and upcoming events', async () => {
    mockedGetUpcomingEvents.mockResolvedValue([event()]);
    renderPage();

    expect(
      screen.getByRole('heading', { name: 'Less scrolling. More living.' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Discover experiences worth showing up for.'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Midnight Echoes')).toBeInTheDocument();
    expect(screen.getByText('Concert')).toBeInTheDocument();
  });

  it('loads with the authenticated token and formats the INR ticket price', async () => {
    mockedGetUpcomingEvents.mockResolvedValue([event({ ticketPrice: 1499 })]);
    renderPage();

    await screen.findByText('Midnight Echoes');
    expect(mockedGetUpcomingEvents).toHaveBeenCalledWith('fixture-token');
    expect(screen.getByText('₹1,499')).toBeInTheDocument();
  });

  it('shows available seats and sold-out status', async () => {
    mockedGetUpcomingEvents.mockResolvedValue([
      event(),
      event({
        id: 'event-2',
        name: 'Courtside Finals',
        category: 'SPORTS',
        seatsAvailable: 0,
      }),
    ]);
    renderPage();

    expect(await screen.findByText('42 seats available')).toBeInTheDocument();
    expect(screen.getAllByText('Sold out')).toHaveLength(2);
  });

  it('shows a loading state while events are fetched', () => {
    mockedGetUpcomingEvents.mockImplementation(
      () =>
        new Promise<EventSummary[]>((resolve) => {
          setTimeout(() => resolve([]), 50);
        }),
    );
    renderPage();

    expect(
      screen.getByRole('status', { name: 'Loading events' }),
    ).toBeInTheDocument();
  });

  it('shows an empty state when no upcoming events exist', async () => {
    mockedGetUpcomingEvents.mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText('No upcoming events')).toBeInTheDocument();
  });

  it('renders search results and serializes category selection', async () => {
    const user = (await import('@testing-library/user-event')).default.setup();
    mockedGetUpcomingEvents.mockResolvedValue([event()]);
    mockedSearchUpcomingEvents.mockResolvedValue([
      event({ id: 'event-sports', name: 'Matchday Live', category: 'SPORTS' }),
    ]);
    renderPage();

    await screen.findByText('Midnight Echoes');
    await user.click(screen.getByRole('button', { name: 'Sports' }));

    expect(await screen.findByText('Matchday Live')).toBeInTheDocument();
    expect(mockedSearchUpcomingEvents).toHaveBeenCalledWith(
      'fixture-token',
      expect.objectContaining({ category: 'SPORTS' }),
      expect.any(AbortSignal),
    );
  });

  it('combines text and filters and preserves zero as a valid minimum price', async () => {
    const user = (await import('@testing-library/user-event')).default.setup();
    mockedGetUpcomingEvents.mockResolvedValue([event()]);
    mockedSearchUpcomingEvents.mockResolvedValue([
      event({ name: 'Free Sundays' }),
    ]);
    renderPage();

    await screen.findByText('Midnight Echoes');
    await user.type(
      screen.getByRole('searchbox', { name: 'Search events' }),
      'Sunday',
    );
    await user.click(screen.getByRole('button', { name: 'Filters' }));
    await user.type(screen.getByLabelText('Venue'), 'Chennai');
    await user.clear(screen.getByLabelText('Minimum price'));
    await user.type(screen.getByLabelText('Minimum price'), '0');
    await user.click(screen.getByRole('button', { name: 'Apply filters' }));

    expect(mockedSearchUpcomingEvents).toHaveBeenCalledWith(
      'fixture-token',
      expect.objectContaining({
        name: 'Sunday',
        venue: 'Chennai',
        minPrice: 0,
      }),
      expect.any(AbortSignal),
    );
  });

  it('rejects invalid date and price ranges before submitting', async () => {
    const user = (await import('@testing-library/user-event')).default.setup();
    mockedGetUpcomingEvents.mockResolvedValue([event()]);
    renderPage();

    await screen.findByText('Midnight Echoes');
    await user.click(screen.getByRole('button', { name: 'Filters' }));
    await user.type(screen.getByLabelText('Start date'), '2027-02-20');
    await user.type(screen.getByLabelText('End date'), '2027-02-10');
    await user.clear(screen.getByLabelText('Minimum price'));
    await user.type(screen.getByLabelText('Minimum price'), '1500');
    await user.clear(screen.getByLabelText('Maximum price'));
    await user.type(screen.getByLabelText('Maximum price'), '500');
    await user.click(screen.getByRole('button', { name: 'Apply filters' }));

    expect(screen.getByRole('alert')).toHaveTextContent(/date|price/i);
    expect(mockedSearchUpcomingEvents).not.toHaveBeenCalled();
  });

  it('clears filters and restores the upcoming-events endpoint', async () => {
    const user = (await import('@testing-library/user-event')).default.setup();
    mockedGetUpcomingEvents.mockResolvedValue([event()]);
    mockedSearchUpcomingEvents.mockResolvedValue([
      event({ name: 'Concert Result' }),
    ]);
    renderPage();

    await screen.findByText('Midnight Echoes');
    await user.click(screen.getByRole('button', { name: 'Concerts' }));
    expect(await screen.findByText('Concert Result')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear all' }));

    expect(mockedGetUpcomingEvents).toHaveBeenCalledWith('fixture-token');
  });

  it('shows a resettable no-results state', async () => {
    mockedGetUpcomingEvents.mockResolvedValue([event()]);
    mockedSearchUpcomingEvents.mockResolvedValue([]);
    renderPage();

    await screen.findByText('Midnight Echoes');
    await (
      await import('@testing-library/user-event')
    ).default
      .setup()
      .type(
        screen.getByRole('searchbox', { name: 'Search events' }),
        'nothing matches',
      );

    expect(await screen.findByText('No events found')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Reset search' }),
    ).toBeInTheDocument();
  });

  it('does not let an older stale result overwrite a newer search', async () => {
    let resolveOld: ((events: EventSummary[]) => void) | undefined;
    mockedGetUpcomingEvents.mockResolvedValue([event()]);
    mockedSearchUpcomingEvents.mockImplementation((_token, filters) =>
      filters.name === 'new'
        ? new Promise<EventSummary[]>((resolve) => {
            resolveOld = resolve;
          })
        : Promise.resolve([event({ id: 'event-new', name: 'New Result' })]),
    );
    renderPage();

    await screen.findByText('Midnight Echoes');
    const user = (await import('@testing-library/user-event')).default.setup();
    await user.type(
      screen.getByRole('searchbox', { name: 'Search events' }),
      'new',
    );

    await user.clear(screen.getByRole('searchbox', { name: 'Search events' }));
    await user.type(
      screen.getByRole('searchbox', { name: 'Search events' }),
      'latest',
    );

    expect(await screen.findByText('New Result')).toBeInTheDocument();
    resolveOld?.([event({ id: 'event-old', name: 'Old Result' })]);
    await Promise.resolve();

    expect(screen.queryByText('Old Result')).not.toBeInTheDocument();
    expect(screen.getByText('New Result')).toBeInTheDocument();
  });

  it('delegates authenticated 401 errors to session invalidation', async () => {
    const unauthorized = new ApiError('Unauthorized', 401);
    mockedGetUpcomingEvents.mockRejectedValue(unauthorized);
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Unauthorized');
    expect(auth.handleAuthenticatedRequestFailure).toHaveBeenCalledWith(
      unauthorized,
    );
  });
});
