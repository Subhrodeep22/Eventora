import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { BookingStatus, EventCategory, Role } from '@prisma/client';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { MAX_PG_INT, MAX_TICKET_PRICE } from '../src/events/events.constants';
import { PrismaService } from '../src/prisma/prisma.service';

interface EventBody {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: string | number;
  seatsAvailable: number;
  deletedAt: string | null;
}

const NONEXISTENT_UUID = '00000000-0000-4000-8000-000000000000';
const EVENT_TEST_USER_A = '00000000-0000-4000-8000-000000000041';
const EVENT_TEST_USER_B = '00000000-0000-4000-8000-000000000042';
const EVENT_TEST_USER_RACE = 'user-e2e-id';

describe('Events (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let adminToken: string;
  let userToken: string;

  const futureIso = (daysFromNow: number): string =>
    new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();

  const buildCreatePayload = (
    overrides: Record<string, unknown> = {},
  ): Record<string, unknown> => ({
    eventCode: 'EVT-2026-001',
    name: 'Summer Music Festival',
    venue: 'Grand Amphitheatre',
    category: EventCategory.CONCERT,
    startsAt: futureIso(10),
    ticketPrice: 49.99,
    seatsAvailable: 100,
    ...overrides,
  });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = moduleFixture.get<PrismaService>(PrismaService);
    jwtService = moduleFixture.get<JwtService>(JwtService);

    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.user.createMany({
      data: [
        {
          id: EVENT_TEST_USER_A,
          name: 'Event Test User A',
          email: 'event-test-user-a@example.test',
          passwordHash: 'not-a-real-password-hash',
        },
        {
          id: EVENT_TEST_USER_B,
          name: 'Event Test User B',
          email: 'event-test-user-b@example.test',
          passwordHash: 'not-a-real-password-hash',
        },
        {
          id: EVENT_TEST_USER_RACE,
          name: 'Event Race User',
          email: 'event-race-user@example.test',
          passwordHash: 'not-a-real-password-hash',
        },
      ],
    });

    adminToken = await jwtService.signAsync({
      sub: 'admin-e2e-id',
      role: Role.ADMIN,
    });
    userToken = await jwtService.signAsync({
      sub: 'user-e2e-id',
      role: Role.USER,
    });
  });

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany({
      where: {
        id: {
          in: [EVENT_TEST_USER_A, EVENT_TEST_USER_B, EVENT_TEST_USER_RACE],
        },
      },
    });
    await app.close();
  });

  describe('Authentication and Admin Authorization', () => {
    it('rejects unauthenticated access across all event endpoints with 401', async () => {
      await request(app.getHttpServer()).get('/api/events').expect(401);
      await request(app.getHttpServer()).get('/api/events/search').expect(401);
      await request(app.getHttpServer())
        .post('/api/events')
        .send(buildCreatePayload())
        .expect(401);
      await request(app.getHttpServer())
        .put(`/api/events/${NONEXISTENT_UUID}`)
        .send({ name: 'Updated' })
        .expect(401);
      await request(app.getHttpServer())
        .delete(`/api/events/${NONEXISTENT_UUID}`)
        .expect(401);
      await request(app.getHttpServer())
        .post(`/api/events/${NONEXISTENT_UUID}/add-seats`)
        .send({ seats: 10 })
        .expect(401);
    });

    it('forbids regular USER from admin event mutation endpoints with 403', async () => {
      await request(app.getHttpServer())
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(buildCreatePayload())
        .expect(403);

      await request(app.getHttpServer())
        .put(`/api/events/${NONEXISTENT_UUID}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Updated' })
        .expect(403);

      await request(app.getHttpServer())
        .delete(`/api/events/${NONEXISTENT_UUID}`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(403);

      await request(app.getHttpServer())
        .post(`/api/events/${NONEXISTENT_UUID}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 10 })
        .expect(403);
    });
  });

  describe('DTO Validation', () => {
    it('rejects invalid CreateEventDto inputs with 400', async () => {
      await request(app.getHttpServer())
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: '   ',
          name: '',
          venue: '   ',
          category: 'INVALID_CATEGORY',
          startsAt: 'not-an-iso-date',
          ticketPrice: -5,
          seatsAvailable: -1,
        })
        .expect(400);

      await request(app.getHttpServer())
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(
          buildCreatePayload({
            ticketPrice: 12.345,
          }),
        )
        .expect(400);

      await request(app.getHttpServer())
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(
          buildCreatePayload({
            ticketPrice: MAX_TICKET_PRICE + 1,
          }),
        )
        .expect(400);

      await request(app.getHttpServer())
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(
          buildCreatePayload({
            seatsAvailable: MAX_PG_INT + 1,
          }),
        )
        .expect(400);
    });

    it('rejects direct modification of seatsAvailable in UpdateEventDto with 400', async () => {
      await request(app.getHttpServer())
        .put(`/api/events/${NONEXISTENT_UUID}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Updated Name',
          seatsAvailable: 500,
        })
        .expect(400);
    });

    it('rejects invalid AddSeatsDto quantities with 400', async () => {
      for (const badSeats of [0, -5, 1.5, MAX_PG_INT + 1]) {
        await request(app.getHttpServer())
          .post(`/api/events/${NONEXISTENT_UUID}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ seats: badSeats })
          .expect(400);
      }
    });
  });

  describe('POST /api/events', () => {
    it('creates an event as ADMIN and persists it in PostgreSQL', async () => {
      const payload = buildCreatePayload();

      const response = await request(app.getHttpServer())
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload)
        .expect(201);

      const body = response.body as EventBody;
      expect(body).toMatchObject({
        eventCode: 'EVT-2026-001',
        name: 'Summer Music Festival',
        venue: 'Grand Amphitheatre',
        category: EventCategory.CONCERT,
        seatsAvailable: 100,
        deletedAt: null,
      });
      expect(Number(body.ticketPrice)).toBeCloseTo(49.99, 2);
      expect(body.id).toBeDefined();

      const stored = await prisma.event.findUnique({ where: { id: body.id } });
      expect(stored).not.toBeNull();
    });

    it('rejects newly created event with startsAt in the past', async () => {
      await request(app.getHttpServer())
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(buildCreatePayload({ startsAt: futureIso(-2) }))
        .expect(400);

      expect(await prisma.event.count()).toBe(0);
    });

    it('rejects duplicate eventCode with 409 Conflict', async () => {
      const payload = buildCreatePayload();

      await request(app.getHttpServer())
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload)
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...payload, name: 'Different Name' })
        .expect(409);
    });

    it('handles concurrent duplicate eventCode creation returning one 201 and one 409', async () => {
      const payload = buildCreatePayload({ eventCode: 'EVT-RACE-1' });

      const [first, second] = await Promise.all([
        request(app.getHttpServer())
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(payload),
        request(app.getHttpServer())
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(payload),
      ]);

      const statuses = [first.status, second.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);
      expect(
        await prisma.event.count({ where: { eventCode: 'EVT-RACE-1' } }),
      ).toBe(1);
    });
  });

  describe('GET /api/events and GET /api/events/search', () => {
    async function seedSearchEvents() {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'EVT-PAST',
            name: 'Past Jazz Night',
            venue: 'Old Hall',
            category: EventCategory.CONCERT,
            startsAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
            ticketPrice: 25,
            seatsAvailable: 50,
          },
          {
            eventCode: 'EVT-DELETED',
            name: 'Cancelled Rock Show',
            venue: 'Main Arena',
            category: EventCategory.CONCERT,
            startsAt: new Date(futureIso(5)),
            ticketPrice: 50,
            seatsAvailable: 50,
            deletedAt: new Date(),
          },
          {
            eventCode: 'EVT-LATER',
            name: 'Tech Summit 2026',
            venue: 'Convention Center',
            category: EventCategory.CONFERENCE,
            startsAt: new Date(futureIso(20)),
            ticketPrice: 150,
            seatsAvailable: 200,
          },
          {
            eventCode: 'EVT-SOON',
            name: 'Indie Rock Live',
            venue: 'Main Arena',
            category: EventCategory.CONCERT,
            startsAt: new Date(futureIso(3)),
            ticketPrice: 40,
            seatsAvailable: 80,
          },
          {
            eventCode: 'EVT-MID',
            name: 'Championship Finals',
            venue: 'National Stadium',
            category: EventCategory.SPORTS,
            startsAt: new Date(futureIso(10)),
            ticketPrice: 75,
            seatsAvailable: 500,
          },
        ],
      });
    }

    it('lists only upcoming non-deleted events sorted by startsAt ascending', async () => {
      await seedSearchEvents();

      const response = await request(app.getHttpServer())
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      const events = response.body as EventBody[];
      expect(events.map((e) => e.eventCode)).toEqual([
        'EVT-SOON',
        'EVT-MID',
        'EVT-LATER',
      ]);
    });

    it('supports individual search filters with case-insensitive partial matching and inclusive ranges', async () => {
      await seedSearchEvents();

      const byName = await request(app.getHttpServer())
        .get('/api/events/search')
        .query({ name: 'rock' })
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);
      expect((byName.body as EventBody[]).map((e) => e.eventCode)).toEqual([
        'EVT-SOON',
      ]);

      const byVenue = await request(app.getHttpServer())
        .get('/api/events/search')
        .query({ venue: 'stadium' })
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);
      expect((byVenue.body as EventBody[]).map((e) => e.eventCode)).toEqual([
        'EVT-MID',
      ]);

      const byCategory = await request(app.getHttpServer())
        .get('/api/events/search')
        .query({ category: EventCategory.CONFERENCE })
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);
      expect((byCategory.body as EventBody[]).map((e) => e.eventCode)).toEqual([
        'EVT-LATER',
      ]);

      const byPriceRange = await request(app.getHttpServer())
        .get('/api/events/search')
        .query({ minPrice: '40', maxPrice: '75' })
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);
      expect(
        (byPriceRange.body as EventBody[]).map((e) => e.eventCode),
      ).toEqual(['EVT-SOON', 'EVT-MID']);

      const byDateRange = await request(app.getHttpServer())
        .get('/api/events/search')
        .query({ startDate: futureIso(8), endDate: futureIso(21) })
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);
      expect((byDateRange.body as EventBody[]).map((e) => e.eventCode)).toEqual(
        ['EVT-MID', 'EVT-LATER'],
      );
    });

    it('combines search filters with AND semantics and returns empty array when none match', async () => {
      await seedSearchEvents();

      const combined = await request(app.getHttpServer())
        .get('/api/events/search')
        .query({
          name: 'Rock',
          venue: 'arena',
          category: EventCategory.CONCERT,
          minPrice: '40',
          maxPrice: '40',
        })
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);
      expect((combined.body as EventBody[]).map((e) => e.eventCode)).toEqual([
        'EVT-SOON',
      ]);

      const empty = await request(app.getHttpServer())
        .get('/api/events/search')
        .query({
          name: 'Rock',
          category: EventCategory.SPORTS,
        })
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);
      expect(empty.body).toEqual([]);
    });

    it('rejects invalid date or price ranges with 400 Bad Request', async () => {
      await request(app.getHttpServer())
        .get('/api/events/search')
        .query({ startDate: futureIso(10), endDate: futureIso(5) })
        .set('Authorization', `Bearer ${userToken}`)
        .expect(400);

      await request(app.getHttpServer())
        .get('/api/events/search')
        .query({ minPrice: '100', maxPrice: '50' })
        .set('Authorization', `Bearer ${userToken}`)
        .expect(400);
    });
  });

  describe('PUT /api/events/:id and DELETE /api/events/:id', () => {
    it('updates an event and allows keeping its existing eventCode', async () => {
      const created = await prisma.event.create({
        data: {
          eventCode: 'EVT-UPD-1',
          name: 'Original Name',
          venue: 'Original Venue',
          category: EventCategory.THEATRE,
          startsAt: new Date(futureIso(10)),
          ticketPrice: 30,
          seatsAvailable: 60,
        },
      });

      const response = await request(app.getHttpServer())
        .put(`/api/events/${created.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-UPD-1',
          name: 'Updated Theatre Night',
          ticketPrice: 35.5,
        })
        .expect(200);

      const body = response.body as EventBody;
      expect(body.name).toBe('Updated Theatre Night');
      expect(body.eventCode).toBe('EVT-UPD-1');
      expect(Number(body.ticketPrice)).toBeCloseTo(35.5, 2);
    });

    it('rejects duplicate eventCode on update with 409 Conflict', async () => {
      const first = await prisma.event.create({
        data: {
          eventCode: 'EVT-FIRST',
          name: 'First',
          venue: 'Venue A',
          category: EventCategory.OTHER,
          startsAt: new Date(futureIso(5)),
          ticketPrice: 10,
          seatsAvailable: 20,
        },
      });
      const second = await prisma.event.create({
        data: {
          eventCode: 'EVT-SECOND',
          name: 'Second',
          venue: 'Venue B',
          category: EventCategory.OTHER,
          startsAt: new Date(futureIso(6)),
          ticketPrice: 15,
          seatsAvailable: 20,
        },
      });

      await request(app.getHttpServer())
        .put(`/api/events/${second.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: first.eventCode })
        .expect(409);
    });

    it('soft-deletes an event via deletedAt without physically removing the row', async () => {
      const created = await prisma.event.create({
        data: {
          eventCode: 'EVT-DEL-1',
          name: 'Delete Me',
          venue: 'Hall',
          category: EventCategory.OTHER,
          startsAt: new Date(futureIso(5)),
          ticketPrice: 20,
          seatsAvailable: 40,
        },
      });

      await request(app.getHttpServer())
        .delete(`/api/events/${created.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const inDb = await prisma.event.findUnique({ where: { id: created.id } });
      expect(inDb).not.toBeNull();
      expect(inDb!.deletedAt).not.toBeNull();

      await request(app.getHttpServer())
        .put(`/api/events/${created.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Should Fail' })
        .expect(404);

      await request(app.getHttpServer())
        .delete(`/api/events/${created.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);
    });

    it('cancels confirmed bookings atomically while preserving cancelled bookings and historical data', async () => {
      const created = await prisma.event.create({
        data: {
          eventCode: 'EVT-DEL-BOOKINGS',
          name: 'Delete with bookings',
          venue: 'Hall',
          category: EventCategory.CONCERT,
          startsAt: new Date(futureIso(5)),
          ticketPrice: 25,
          seatsAvailable: 20,
        },
      });

      const first = await prisma.booking.create({
        data: {
          eventId: created.id,
          userId: EVENT_TEST_USER_A,
          tickets: 2,
          unitPrice: 25,
          totalPrice: 50,
          status: BookingStatus.CONFIRMED,
        },
      });
      const second = await prisma.booking.create({
        data: {
          eventId: created.id,
          userId: EVENT_TEST_USER_B,
          tickets: 3,
          unitPrice: 25,
          totalPrice: 75,
          status: BookingStatus.CONFIRMED,
        },
      });
      const existingCancellation = new Date('2026-12-12T10:00:00.000Z');
      const previouslyCancelled = await prisma.booking.create({
        data: {
          eventId: created.id,
          userId: EVENT_TEST_USER_A,
          tickets: 4,
          unitPrice: 25,
          totalPrice: 100,
          status: BookingStatus.CANCELLED,
          cancelledAt: existingCancellation,
        },
      });

      await request(app.getHttpServer())
        .delete(`/api/events/${created.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      const bookings = await prisma.booking.findMany({
        where: { eventId: created.id },
        orderBy: { tickets: 'asc' },
      });
      const cancelledFirst = bookings.find(
        (booking) => booking.id === first.id,
      )!;
      const cancelledSecond = bookings.find(
        (booking) => booking.id === second.id,
      )!;
      const unchanged = bookings.find(
        (booking) => booking.id === previouslyCancelled.id,
      )!;

      expect(cancelledFirst.status).toBe(BookingStatus.CANCELLED);
      expect(cancelledFirst.cancelledAt).not.toBeNull();
      expect(cancelledFirst.tickets).toBe(2);
      expect(cancelledFirst.unitPrice.toString()).toBe('25.00');
      expect(cancelledFirst.totalPrice.toString()).toBe('50.00');
      expect(cancelledSecond.status).toBe(BookingStatus.CANCELLED);
      expect(cancelledSecond.cancelledAt).not.toBeNull();
      expect(unchanged.status).toBe(BookingStatus.CANCELLED);
      expect(unchanged.cancelledAt?.toISOString()).toBe(
        existingCancellation.toISOString(),
      );
      expect(unchanged.tickets).toBe(4);
    });

    it('keeps booking and deletion consistent under concurrency', async () => {
      const created = await prisma.event.create({
        data: {
          eventCode: 'EVT-DEL-RACE',
          name: 'Deletion race',
          venue: 'Hall',
          category: EventCategory.OTHER,
          startsAt: new Date(futureIso(5)),
          ticketPrice: 10,
          seatsAvailable: 1,
        },
      });

      const [deleteResult, bookingResult] = await Promise.all([
        request(app.getHttpServer())
          .delete(`/api/events/${created.id}`)
          .set('Authorization', `Bearer ${adminToken}`),
        request(app.getHttpServer())
          .post(`/api/events/${created.id}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: 1 }),
      ]);

      expect([200, 404]).toContain(deleteResult.status);
      expect([201, 404, 409]).toContain(bookingResult.status);

      const inDb = await prisma.event.findUnique({ where: { id: created.id } });
      expect(inDb?.deletedAt).not.toBeNull();
      const bookings = await prisma.booking.findMany({
        where: { eventId: created.id },
      });
      if (bookings.length > 0) {
        expect(
          bookings.every(
            (booking) => booking.status === BookingStatus.CANCELLED,
          ),
        ).toBe(true);
      }
    });

    it('returns 404 for nonexistent event IDs on update and delete', async () => {
      await request(app.getHttpServer())
        .put(`/api/events/${NONEXISTENT_UUID}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Missing' })
        .expect(404);

      await request(app.getHttpServer())
        .delete(`/api/events/${NONEXISTENT_UUID}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('adds seats atomically and handles concurrent seat additions without lost updates', async () => {
      const created = await prisma.event.create({
        data: {
          eventCode: 'EVT-SEATS-1',
          name: 'Seat Test Concert',
          venue: 'Arena',
          category: EventCategory.CONCERT,
          startsAt: new Date(futureIso(8)),
          ticketPrice: 50,
          seatsAvailable: 10,
        },
      });

      const single = await request(app.getHttpServer())
        .post(`/api/events/${created.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 5 })
        .expect(200);
      expect((single.body as EventBody).seatsAvailable).toBe(15);

      const concurrentResponses = await Promise.all(
        Array.from({ length: 5 }, () =>
          request(app.getHttpServer())
            .post(`/api/events/${created.id}/add-seats`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ seats: 5 }),
        ),
      );
      for (const res of concurrentResponses) {
        expect(res.status).toBe(200);
      }

      const afterConcurrent = await prisma.event.findUnique({
        where: { id: created.id },
      });
      expect(afterConcurrent!.seatsAvailable).toBe(40);
    });

    it('prevents seat overflow beyond PostgreSQL integer limit', async () => {
      const nearLimit = await prisma.event.create({
        data: {
          eventCode: 'EVT-OVERFLOW',
          name: 'Overflow Event',
          venue: 'Arena',
          category: EventCategory.CONCERT,
          startsAt: new Date(futureIso(8)),
          ticketPrice: 50,
          seatsAvailable: MAX_PG_INT - 5,
        },
      });

      await request(app.getHttpServer())
        .post(`/api/events/${nearLimit.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 10 })
        .expect(400);

      const unchanged = await prisma.event.findUnique({
        where: { id: nearLimit.id },
      });
      expect(unchanged!.seatsAvailable).toBe(MAX_PG_INT - 5);
    });

    it('returns 404 when adding seats to nonexistent or soft-deleted event', async () => {
      await request(app.getHttpServer())
        .post(`/api/events/${NONEXISTENT_UUID}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 10 })
        .expect(404);

      const deleted = await prisma.event.create({
        data: {
          eventCode: 'EVT-SEATS-DEL',
          name: 'Deleted Event',
          venue: 'Arena',
          category: EventCategory.OTHER,
          startsAt: new Date(futureIso(8)),
          ticketPrice: 20,
          seatsAvailable: 10,
          deletedAt: new Date(),
        },
      });

      await request(app.getHttpServer())
        .post(`/api/events/${deleted.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 10 })
        .expect(404);
    });
  });
});
