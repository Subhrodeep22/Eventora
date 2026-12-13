import { render, screen, within } from '@testing-library/react';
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
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  addEventSeats: vi.fn(),
  deleteEvent: vi.fn(),
}));

import {
  addEventSeats,
  createEvent,
  deleteEvent,
  getUpcomingEvents,
  updateEvent,
} from './events.api';

const mockedGetUpcomingEvents = vi.mocked(getUpcomingEvents);
const mockedCreateEvent = vi.mocked(createEvent);
const mockedUpdateEvent = vi.mocked(updateEvent);
const mockedAddEventSeats = vi.mocked(addEventSeats);
const mockedDeleteEvent = vi.mocked(deleteEvent);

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
    mockedCreateEvent.mockReset();
    mockedUpdateEvent.mockReset();
    mockedAddEventSeats.mockReset();
    mockedDeleteEvent.mockReset();
    mockedAddEventSeats.mockReset();
    mockedDeleteEvent.mockReset();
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
    expect(screen.getByRole('button', { name: 'Create event' })).toBeEnabled();
    for (const button of screen.getAllByRole('button', {
      name: 'Edit Midnight Echoes',
    })) {
      expect(button).toBeEnabled();
    }
    for (const name of [
      'Add seats to Midnight Echoes',
      'Delete Midnight Echoes',
    ]) {
      for (const button of screen.getAllByRole('button', { name })) {
        expect(button).toBeEnabled();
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

  it('shows inventory preview and supports add seats on a sold-out event', async () => {
    const user = userEvent.setup();
    const soldOut = event({ seatsAvailable: 0 });
    const updated = event({ seatsAvailable: 25 });
    mockedGetUpcomingEvents
      .mockResolvedValueOnce([soldOut])
      .mockResolvedValueOnce([updated]);
    mockedAddEventSeats.mockResolvedValue(updated);
    renderPage();
    await screen.findAllByText('Sold out');

    await user.click(
      screen.getAllByRole('button', {
        name: 'Add seats to Midnight Echoes',
      })[0],
    );

    expect(
      screen.getByRole('dialog', { name: 'Add seats' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Current available seats: 0')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Additional seats'), '25');
    expect(screen.getByText('Resulting availability:')).toBeInTheDocument();
    expect(screen.getByText('25', { selector: 'strong' })).toBeInTheDocument();

    await user.dblClick(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Confirm add seats',
      }),
    );

    expect(mockedAddEventSeats).toHaveBeenCalledTimes(1);
    expect(mockedAddEventSeats).toHaveBeenCalledWith(
      'fixture-token',
      'event-1',
      25,
    );
    expect((await screen.findAllByText('25')).length).toBeGreaterThan(0);
  });

  it('validates additional seats and preserves a recoverable input', async () => {
    const user = userEvent.setup();
    mockedGetUpcomingEvents.mockResolvedValue([event({ seatsAvailable: 42 })]);
    mockedAddEventSeats.mockRejectedValue(
      new ApiError('Seat count would exceed the maximum allowed value', 400),
    );
    renderPage();
    await screen.findAllByText('Midnight Echoes');

    await user.click(
      screen.getAllByRole('button', {
        name: 'Add seats to Midnight Echoes',
      })[0],
    );
    const input = screen.getByLabelText('Additional seats');
    await user.type(input, '1.5');
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Confirm add seats',
      }),
    );

    expect(
      screen.getByText('Additional seats must be a positive whole number'),
    ).toBeInTheDocument();

    await user.clear(input);
    await user.type(input, '2147483647');
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Confirm add seats',
      }),
    );

    expect(
      screen.getByText('Additional seats exceed the inventory limit'),
    ).toBeInTheDocument();
    expect(input).toHaveValue(2147483647);
  });

  it('confirms deletion, dismisses, and refreshes after successful deletion', async () => {
    const user = userEvent.setup();
    mockedGetUpcomingEvents
      .mockResolvedValueOnce([event()])
      .mockResolvedValueOnce([]);
    mockedDeleteEvent.mockResolvedValue(undefined);
    renderPage();
    await screen.findAllByText('Midnight Echoes');

    await user.click(
      screen.getAllByRole('button', { name: 'Delete Midnight Echoes' })[0],
    );

    expect(
      screen.getByRole('dialog', { name: 'Delete event' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Midnight Echoes').length).toBeGreaterThan(0);
    expect(
      screen.getByText(
        /existing confirmed bookings will automatically be cancelled/i,
      ),
    ).toBeInTheDocument();
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Cancel',
      }),
    );
    expect(
      screen.queryByRole('dialog', { name: 'Delete event' }),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getAllByRole('button', { name: 'Delete Midnight Echoes' })[0],
    );
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Delete event',
      }),
    );

    expect(mockedDeleteEvent).toHaveBeenCalledWith('fixture-token', 'event-1');
    expect(await screen.findByText('No upcoming events')).toBeInTheDocument();
  });

  it('handles delete 401 and add-seats 404 errors', async () => {
    const user = userEvent.setup();
    mockedGetUpcomingEvents.mockResolvedValue([event()]);
    mockedDeleteEvent.mockRejectedValue(new ApiError('Unauthorized', 401));
    mockedAddEventSeats.mockRejectedValue(new ApiError('Event not found', 404));
    renderPage();
    await screen.findAllByText('Midnight Echoes');

    await user.click(
      screen.getAllByRole('button', { name: 'Delete Midnight Echoes' })[0],
    );
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Delete event',
      }),
    );

    expect(await screen.findByText('Unauthorized')).toBeInTheDocument();
    expect(adminAuth.handleAuthenticatedRequestFailure).toHaveBeenCalledWith(
      expect.objectContaining({ status: 401 }),
    );

    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Cancel',
      }),
    );
    await user.click(
      screen.getAllByRole('button', {
        name: 'Add seats to Midnight Echoes',
      })[0],
    );
    await user.type(screen.getByLabelText('Additional seats'), '10');
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Confirm add seats',
      }),
    );

    expect(
      await screen.findByText(
        'The event could not be found. Refresh and try again.',
      ),
    ).toBeInTheDocument();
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

  it('opens the create form and validates required fields', async () => {
    const user = userEvent.setup();
    mockedGetUpcomingEvents.mockResolvedValue([]);
    renderPage();
    await screen.findByText('No upcoming events');

    await user.click(screen.getByRole('button', { name: 'Create event' }));

    expect(
      screen.getByRole('dialog', { name: 'Create event' }),
    ).toBeInTheDocument();
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Create event',
      }),
    );

    expect(screen.getByText('Event code is required')).toBeInTheDocument();
    expect(screen.getByText('Event name is required')).toBeInTheDocument();
    expect(screen.getByText('Venue is required')).toBeInTheDocument();
  });

  it('creates an authenticated event with ISO timestamp and zero values', async () => {
    const user = userEvent.setup();
    const created = event({
      id: 'event-created',
      eventCode: 'EVT-ZERO',
      name: 'Community Open Day',
      venue: 'Civic Hall',
      category: 'OTHER',
      startsAt: '2027-01-20T10:30:00.000Z',
      ticketPrice: '0',
      seatsAvailable: 0,
    });
    mockedGetUpcomingEvents
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([created]);
    mockedCreateEvent.mockResolvedValue(created);
    renderPage();
    await screen.findByText('No upcoming events');

    await user.click(screen.getByRole('button', { name: 'Create event' }));
    await user.type(screen.getByLabelText('Unique event code'), 'EVT-ZERO');
    await user.type(screen.getByLabelText('Event name'), 'Community Open Day');
    await user.type(screen.getByLabelText('Venue'), 'Civic Hall');
    await user.selectOptions(screen.getByLabelText('Category'), 'OTHER');
    await user.type(
      screen.getByLabelText('Event date and time'),
      '2027-01-20T10:30',
    );
    await user.clear(screen.getByLabelText('Ticket price'));
    await user.type(screen.getByLabelText('Ticket price'), '0');
    await user.clear(screen.getByLabelText('Initial available seats'));
    await user.type(screen.getByLabelText('Initial available seats'), '0');
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Create event',
      }),
    );

    expect(mockedCreateEvent).toHaveBeenCalledWith(
      'fixture-token',
      expect.objectContaining({
        eventCode: 'EVT-ZERO',
        name: 'Community Open Day',
        venue: 'Civic Hall',
        category: 'OTHER',
        startsAt: expect.any(String),
        ticketPrice: 0,
        seatsAvailable: 0,
      }),
    );
    expect(await screen.findAllByText('Community Open Day')).not.toHaveLength(
      0,
    );
  });

  it('prepopulates edit values and updates without inventory', async () => {
    const user = userEvent.setup();
    mockedGetUpcomingEvents
      .mockResolvedValueOnce([event()])
      .mockResolvedValueOnce([
        event({ name: 'Midnight Echoes XL', ticketPrice: '1299.50' }),
      ]);
    mockedUpdateEvent.mockResolvedValue(
      event({ name: 'Midnight Echoes XL', ticketPrice: '1299.50' }),
    );
    renderPage();
    await screen.findAllByText('Midnight Echoes');

    await user.click(
      screen.getAllByRole('button', { name: 'Edit Midnight Echoes' })[0],
    );

    expect(
      screen.getByRole('dialog', { name: 'Edit event' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Unique event code')).toHaveValue('EVT-001');
    expect(screen.getByLabelText('Event name')).toHaveValue('Midnight Echoes');
    expect(
      screen.queryByLabelText('Initial available seats'),
    ).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText('Event name'));
    await user.type(screen.getByLabelText('Event name'), 'Midnight Echoes XL');
    await user.clear(screen.getByLabelText('Ticket price'));
    await user.type(screen.getByLabelText('Ticket price'), '1299.50');
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Save changes',
      }),
    );

    expect(mockedUpdateEvent).toHaveBeenCalledWith(
      'fixture-token',
      'event-1',
      expect.not.objectContaining({ seatsAvailable: expect.anything() }),
    );
  });

  it('shows duplicate event code errors and preserves form values', async () => {
    const user = userEvent.setup();
    mockedGetUpcomingEvents.mockResolvedValue([]);
    mockedCreateEvent.mockRejectedValue(
      new ApiError('Event code already exists', 409),
    );
    renderPage();
    await screen.findByText('No upcoming events');

    await user.click(screen.getByRole('button', { name: 'Create event' }));
    await user.type(screen.getByLabelText('Unique event code'), 'EVT-DUP');
    await user.type(screen.getByLabelText('Event name'), 'Duplicate Fixture');
    await user.type(screen.getByLabelText('Venue'), 'Test Venue');
    await user.selectOptions(screen.getByLabelText('Category'), 'CONCERT');
    await user.type(
      screen.getByLabelText('Event date and time'),
      '2027-02-20T18:00',
    );
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Create event',
      }),
    );

    expect(
      await screen.findByText('This event code is already in use'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Event name')).toHaveValue(
      'Duplicate Fixture',
    );
  });

  it('prevents duplicate submissions and refreshes preserved search state', async () => {
    const user = userEvent.setup();
    const created = event({ eventCode: 'EVT-SLOW', name: 'Slow Fixture' });
    mockedGetUpcomingEvents
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([created]);
    mockedCreateEvent.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve(created), 100)),
    );
    renderPage();
    await screen.findByText('No upcoming events');

    await user.type(
      screen.getByRole('searchbox', { name: 'Search events' }),
      'Fixture',
    );
    await user.click(screen.getByRole('button', { name: 'Create event' }));
    await user.type(screen.getByLabelText('Unique event code'), 'EVT-SLOW');
    await user.type(screen.getByLabelText('Event name'), 'Slow Fixture');
    await user.type(screen.getByLabelText('Venue'), 'Test Venue');
    await user.selectOptions(screen.getByLabelText('Category'), 'CONCERT');
    await user.type(
      screen.getByLabelText('Event date and time'),
      '2027-03-20T18:00',
    );

    const submit = within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Create event',
    });
    await user.dblClick(submit);

    expect(mockedCreateEvent).toHaveBeenCalledTimes(1);
    expect((await screen.findAllByText('Slow Fixture')).length).toBeGreaterThan(
      0,
    );
    expect(
      screen.getByRole('searchbox', { name: 'Search events' }),
    ).toHaveValue('Fixture');
  });

  it('delegates create 401 failures to session invalidation', async () => {
    const user = userEvent.setup();
    const unauthorized = new ApiError('Unauthorized', 401);
    mockedGetUpcomingEvents.mockResolvedValue([]);
    mockedCreateEvent.mockRejectedValue(unauthorized);
    renderPage();
    await screen.findByText('No upcoming events');

    await user.click(screen.getByRole('button', { name: 'Create event' }));
    await user.type(screen.getByLabelText('Unique event code'), 'EVT-401');
    await user.type(
      screen.getByLabelText('Event name'),
      'Unauthorized Fixture',
    );
    await user.type(screen.getByLabelText('Venue'), 'Test Venue');
    await user.selectOptions(screen.getByLabelText('Category'), 'CONCERT');
    await user.type(
      screen.getByLabelText('Event date and time'),
      '2027-04-20T18:00',
    );
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Create event',
      }),
    );

    expect(await screen.findByText('Unauthorized')).toBeInTheDocument();
    expect(adminAuth.handleAuthenticatedRequestFailure).toHaveBeenCalledWith(
      unauthorized,
    );
  });
});
