import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthContextValue } from '@/features/auth/auth.context';
import { ApiError } from '@/lib/api-client';
import type { EventSummary } from './event.types';
import { EventManagement } from './EventManagement';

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

const adminAuth: AuthContextValue = {
  user: {
    id: 'admin-1',
    name: 'Asha Rao',
    email: 'asha@example.com',
    role: 'ADMIN',
    createdAt: '2026-12-13T10:00:00.000Z',
  },
  accessToken: 'fixture-token',
  isAuthenticated: true,
  isAdmin: true,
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
    eventCode: 'EVT-001',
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
  authState.value = adminAuth;
  return render(
    <MemoryRouter>
      <EventManagement />
    </MemoryRouter>,
  );
}

describe('event management dashboard', () => {
  beforeEach(() => {
    mockedGetUpcomingEvents.mockReset();
    vi.mocked(adminAuth.handleAuthenticatedRequestFailure).mockReset();
  });

  it('renders actual event data and derived summary metrics', async () => {
    mockedGetUpcomingEvents.mockResolvedValue([
      event(),
      event({
        id: 'event-2',
        eventCode: 'EVT-002',
        name: 'Courtside Finals',
        venue: 'National Stadium',
        category: 'SPORTS',
        ticketPrice: 799,
        seatsAvailable: 0,
      }),
      event({
        id: 'event-3',
        eventCode: 'EVT-003',
        name: 'Product Leaders Summit',
        venue: 'Convention Hall',
        category: 'CONFERENCE',
        ticketPrice: '2499.50',
        seatsAvailable: 18,
      }),
    ]);

    renderPage();

    expect(
      (await screen.findAllByText('Midnight Echoes')).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText('EVT-001').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Bangalore Arena').length).toBeGreaterThan(0);
    expect(screen.getAllByText('₹1,499').length).toBeGreaterThan(0);

    expect(screen.getByTestId('summary-upcoming')).toHaveTextContent('3');
    expect(screen.getByTestId('summary-seats')).toHaveTextContent('60');
    expect(screen.getByTestId('summary-sold-out')).toHaveTextContent('1');
  });

  it('searches the loaded catalogue locally by name, code, venue and category', async () => {
    const user = userEvent.setup();
    mockedGetUpcomingEvents.mockResolvedValue([
      event(),
      event({
        id: 'event-2',
        eventCode: 'EVT-002',
        name: 'Courtside Finals',
        venue: 'National Stadium',
        category: 'SPORTS',
      }),
    ]);

    renderPage();
    await screen.findAllByText('Midnight Echoes');

    const search = screen.getByRole('searchbox', { name: 'Search events' });
    await user.type(search, 'National');

    expect(screen.queryByText('Midnight Echoes')).not.toBeInTheDocument();
    expect(screen.getAllByText('Courtside Finals').length).toBeGreaterThan(0);

    await user.clear(search);
    await user.type(search, 'EVT-001');
    expect(screen.getAllByText('Midnight Echoes').length).toBeGreaterThan(0);
    expect(screen.queryByText('Courtside Finals')).not.toBeInTheDocument();
  });

  it('shows sold-out availability and disabled mutation actions', async () => {
    mockedGetUpcomingEvents.mockResolvedValue([event({ seatsAvailable: 0 })]);

    renderPage();

    expect((await screen.findAllByText('Sold out')).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Create event' })).toBeDisabled();
    for (const name of [
      'Edit Midnight Echoes',
      'Add seats to Midnight Echoes',
      'Delete Midnight Echoes',
    ]) {
      for (const button of screen.getAllByRole('button', { name })) {
        expect(button).toBeDisabled();
      }
    }
  });

  it('shows a loading skeleton while the catalogue is fetched', () => {
    mockedGetUpcomingEvents.mockImplementation(
      () => new Promise<EventSummary[]>(() => undefined),
    );

    renderPage();

    expect(
      screen.getByRole('status', { name: 'Loading event management' }),
    ).toBeInTheDocument();
  });

  it('shows an empty state for an empty upcoming catalogue', async () => {
    mockedGetUpcomingEvents.mockResolvedValue([]);

    renderPage();

    expect(await screen.findByText('No upcoming events')).toBeInTheDocument();
  });

  it('shows an error and retries the catalogue request', async () => {
    const user = userEvent.setup();
    mockedGetUpcomingEvents
      .mockRejectedValueOnce(new Error('Catalog unavailable'))
      .mockResolvedValueOnce([event()]);

    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Catalog unavailable',
    );
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(
      (await screen.findAllByText('Midnight Echoes')).length,
    ).toBeGreaterThan(0);
  });

  it('delegates authenticated 401 errors to session invalidation', async () => {
    const unauthorized = new ApiError('Unauthorized', 401);
    mockedGetUpcomingEvents.mockRejectedValue(unauthorized);

    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Unauthorized');
    expect(adminAuth.handleAuthenticatedRequestFailure).toHaveBeenCalledWith(
      unauthorized,
    );
  });
});
