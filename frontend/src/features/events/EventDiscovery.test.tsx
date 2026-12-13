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
}));

import { getUpcomingEvents } from './events.api';

const mockedGetUpcomingEvents = vi.mocked(getUpcomingEvents);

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
