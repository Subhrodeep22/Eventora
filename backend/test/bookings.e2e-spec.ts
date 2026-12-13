import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import {
  Booking,
  BookingStatus,
  Event,
  EventCategory,
  Prisma,
  Role,
} from '@prisma/client';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { MAX_PG_INT } from '../src/events/events.constants';
import { PrismaService } from '../src/prisma/prisma.service';

interface BookingBody {
  id: string;
  eventId: string;
  userId: string;
  tickets: number;
  unitPrice: string | number;
  totalPrice: string | number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: EventCategory;
    startsAt: string;
    ticketPrice: string | number;
    seatsAvailable: number;
    deletedAt: string | null;
  };
}

const EVENT_PREFIX = 'BOOK-E2E-';
const USER_A = '00000000-0000-4000-8000-000000000001';
const USER_B = '00000000-0000-4000-8000-000000000002';
const TEST_USER_IDS = [USER_A, USER_B];
const EVENT_ID = '00000000-0000-4000-8000-000000000010';
const BOOKING_ID = '00000000-0000-4000-8000-000000000020';

describe('Bookings (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let userAToken: string;
  let userBToken: string;

  const futureStartsAt = new Date('2099-06-01T18:00:00.000Z');
  const pastStartsAt = new Date('2020-06-01T18:00:00.000Z');

  async function cleanupFixtures(): Promise<void> {
    await dropDeferredBookingFailure();
    const fixtures = await prisma.event.findMany({
      where: { eventCode: { startsWith: EVENT_PREFIX } },
      select: { id: true },
    });
    await prisma.booking.deleteMany({
      where: {
        OR: [
          { userId: { in: TEST_USER_IDS } },
          { eventId: { in: fixtures.map(({ id }) => id) } },
        ],
      },
    });
    await prisma.event.deleteMany({
      where: { eventCode: { startsWith: EVENT_PREFIX } },
    });
  }

  async function dropDeferredBookingFailure(): Promise<void> {
    await prisma.$executeRawUnsafe(
      'DROP TRIGGER IF EXISTS "booking_e2e_fail_at_commit" ON "Booking"',
    );
    await prisma.$executeRawUnsafe(
      'DROP FUNCTION IF EXISTS public.booking_e2e_fail_at_commit()',
    );
  }

  async function createEvent(
    code: string,
    overrides: Partial<Prisma.EventUncheckedCreateInput> = {},
  ): Promise<Event> {
    return prisma.event.create({
      data: {
        eventCode: `${EVENT_PREFIX}${code}`,
        name: 'Booking Test Event',
        venue: 'Booking Test Hall',
        category: EventCategory.CONCERT,
        startsAt: futureStartsAt,
        ticketPrice: new Prisma.Decimal('17.25'),
        seatsAvailable: 10,
        ...overrides,
      },
    });
  }

  async function createBooking(
    event: Event,
    userId: string,
    tickets: number,
    overrides: Partial<Prisma.BookingUncheckedCreateInput> = {},
  ): Promise<Booking> {
    const unitPrice = new Prisma.Decimal('17.25');
    return prisma.booking.create({
      data: {
        eventId: event.id,
        userId,
        tickets,
        unitPrice,
        totalPrice: unitPrice.mul(tickets),
        status: BookingStatus.CONFIRMED,
        ...overrides,
      },
    });
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = moduleFixture.get<PrismaService>(PrismaService);
    jwtService = moduleFixture.get<JwtService>(JwtService);
    await cleanupFixtures();
    await prisma.user.deleteMany({ where: { id: { in: TEST_USER_IDS } } });
    await prisma.user.createMany({
      data: [
        {
          id: USER_A,
          name: 'Booking User A',
          email: 'booking-user-a@example.test',
          passwordHash: 'not-a-real-password-hash',
        },
        {
          id: USER_B,
          name: 'Booking User B',
          email: 'booking-user-b@example.test',
          passwordHash: 'not-a-real-password-hash',
        },
      ],
    });

    userAToken = await jwtService.signAsync({ sub: USER_A, role: Role.USER });
    userBToken = await jwtService.signAsync({ sub: USER_B, role: Role.USER });
  });

  beforeEach(async () => {
    await cleanupFixtures();
  });

  afterAll(async () => {
    await cleanupFixtures();
    await prisma.user.deleteMany({ where: { id: { in: TEST_USER_IDS } } });
    await app.close();
  });

  describe('Authentication and DTO validation', () => {
    it('requires authentication for booking, history, and cancellation', async () => {
      await request(app.getHttpServer())
        .post(`/api/events/${EVENT_ID}/book`)
        .send({ tickets: 1 })
        .expect(401);
      await request(app.getHttpServer()).get('/api/bookings/me').expect(401);
      await request(app.getHttpServer())
        .post(`/api/bookings/${BOOKING_ID}/cancel`)
        .expect(401);
    });

    it('rejects zero, negative, fractional, and over-limit ticket quantities', async () => {
      for (const tickets of [0, -1, 1.5, MAX_PG_INT + 1]) {
        await request(app.getHttpServer())
          .post(`/api/events/${EVENT_ID}/book`)
          .set('Authorization', `Bearer ${userAToken}`)
          .send({ tickets })
          .expect(400);
      }
    });
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, decrements inventory, and returns persisted prices', async () => {
      const event = await createEvent('CREATE');

      const response = await request(app.getHttpServer())
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 3 })
        .expect(201);

      const booking = response.body as BookingBody;
      expect(booking).toMatchObject({
        eventId: event.id,
        userId: USER_A,
        tickets: 3,
        status: BookingStatus.CONFIRMED,
        event: { id: event.id, seatsAvailable: 7 },
      });
      expect(Number(booking.unitPrice)).toBeCloseTo(17.25, 2);
      expect(Number(booking.totalPrice)).toBeCloseTo(51.75, 2);
      expect(booking.cancelledAt).toBeNull();
      expect(JSON.stringify(booking)).not.toContain('passwordHash');
      expect(
        await prisma.event.findUniqueOrThrow({ where: { id: event.id } }),
      ).toMatchObject({ seatsAvailable: 7 });
    });

    it('allows booking exactly all remaining seats', async () => {
      const event = await createEvent('ALL-SEATS', { seatsAvailable: 4 });

      await request(app.getHttpServer())
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 4 })
        .expect(201);

      expect(
        (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
          .seatsAvailable,
      ).toBe(0);
    });

    it('rejects insufficient inventory without changing the event or creating a booking', async () => {
      const event = await createEvent('INSUFFICIENT', { seatsAvailable: 2 });

      await request(app.getHttpServer())
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 3 })
        .expect(409);

      expect(
        (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
          .seatsAvailable,
      ).toBe(2);
      expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(
        0,
      );
    });

    it('rejects nonexistent, started, and soft-deleted events', async () => {
      await request(app.getHttpServer())
        .post(`/api/events/${EVENT_ID}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 1 })
        .expect(404);

      const pastEvent = await createEvent('PAST', { startsAt: pastStartsAt });
      await request(app.getHttpServer())
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 1 })
        .expect(400);

      const deletedEvent = await createEvent('DELETED', {
        deletedAt: new Date('2026-01-01T00:00:00.000Z'),
      });
      await request(app.getHttpServer())
        .post(`/api/events/${deletedEvent.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 1 })
        .expect(404);
    });

    it('does not oversell when concurrent requests compete for limited inventory', async () => {
      const event = await createEvent('COMPETE', { seatsAvailable: 5 });
      const makeRequest = (token: string) =>
        request(app.getHttpServer())
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 4 });

      const responses = await Promise.all([
        makeRequest(userAToken),
        makeRequest(userBToken),
      ]);

      expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect(
        (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
          .seatsAvailable,
      ).toBe(1);
      expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(
        1,
      );
    });

    it('rolls back reserved inventory when booking insertion fails at transaction commit', async () => {
      const event = await createEvent('ROLLBACK', { seatsAvailable: 6 });
      await prisma.$executeRawUnsafe(`
        CREATE OR REPLACE FUNCTION public.booking_e2e_fail_at_commit()
        RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          RAISE EXCEPTION 'forced deferred booking failure';
        END;
        $$
      `);
      await prisma.$executeRawUnsafe(`
        CREATE CONSTRAINT TRIGGER "booking_e2e_fail_at_commit"
        AFTER INSERT ON "Booking"
        DEFERRABLE INITIALLY DEFERRED
        FOR EACH ROW EXECUTE FUNCTION public.booking_e2e_fail_at_commit()
      `);

      const response = await request(app.getHttpServer())
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 2 });

      expect(response.status).toBe(500);
      expect(
        (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
          .seatsAvailable,
      ).toBe(6);
      expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(
        0,
      );
      await dropDeferredBookingFailure();
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the user’s confirmed and cancelled history with event details and historical prices', async () => {
      const historicalEvent = await createEvent('HISTORY-OLD', {
        ticketPrice: new Prisma.Decimal('10.00'),
        deletedAt: new Date('2026-12-01T00:00:00.000Z'),
      });
      const currentEvent = await createEvent('HISTORY-NEW', {
        ticketPrice: new Prisma.Decimal('25.00'),
      });
      await prisma.event.update({
        where: { id: historicalEvent.id },
        data: { ticketPrice: new Prisma.Decimal('99.00') },
      });

      await createBooking(historicalEvent, USER_A, 2, {
        unitPrice: new Prisma.Decimal('10.00'),
        totalPrice: new Prisma.Decimal('20.00'),
        status: BookingStatus.CANCELLED,
        bookedAt: new Date('2026-12-10T10:00:00.000Z'),
        cancelledAt: new Date('2026-12-11T10:00:00.000Z'),
      });
      await createBooking(currentEvent, USER_A, 1, {
        unitPrice: new Prisma.Decimal('25.00'),
        totalPrice: new Prisma.Decimal('25.00'),
        bookedAt: new Date('2026-12-12T10:00:00.000Z'),
      });
      await createBooking(currentEvent, USER_B, 5);

      const response = await request(app.getHttpServer())
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userAToken}`)
        .expect(200);

      const bookings = response.body as BookingBody[];
      expect(bookings).toHaveLength(2);
      expect(bookings.map(({ tickets }) => tickets)).toEqual([1, 2]);
      expect(bookings[0].status).toBe(BookingStatus.CONFIRMED);
      expect(bookings[1].status).toBe(BookingStatus.CANCELLED);
      expect(Number(bookings[1].unitPrice)).toBe(10);
      expect(Number(bookings[1].totalPrice)).toBe(20);
      expect(bookings[1].event.deletedAt).not.toBeNull();
      expect(Number(bookings[1].event.ticketPrice)).toBe(99);
      expect(bookings.every(({ userId }) => userId === USER_A)).toBe(true);
      expect(JSON.stringify(bookings)).not.toContain('passwordHash');
      expect(JSON.stringify(bookings)).not.toContain('"user"');
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('cancels an owned booking and restores exactly its tickets', async () => {
      const event = await createEvent('CANCEL', { seatsAvailable: 7 });
      const booking = await createBooking(event, USER_A, 3);

      const response = await request(app.getHttpServer())
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`)
        .expect(200);

      expect((response.body as BookingBody).status).toBe(
        BookingStatus.CANCELLED,
      );
      expect((response.body as BookingBody).cancelledAt).not.toBeNull();
      expect(
        (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
          .seatsAvailable,
      ).toBe(10);
    });

    it('forbids another user from cancelling the booking', async () => {
      const event = await createEvent('OTHER-OWNER', { seatsAvailable: 7 });
      const booking = await createBooking(event, USER_A, 3);

      await request(app.getHttpServer())
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${userBToken}`)
        .expect(403);

      expect(
        (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
          .seatsAvailable,
      ).toBe(7);
      expect(
        (await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }))
          .status,
      ).toBe(BookingStatus.CONFIRMED);
    });

    it('rejects cancellation after the event starts', async () => {
      const event = await createEvent('CANCEL-PAST', {
        startsAt: pastStartsAt,
        seatsAvailable: 7,
      });
      const booking = await createBooking(event, USER_A, 3);

      await request(app.getHttpServer())
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`)
        .expect(409);

      expect(
        (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
          .seatsAvailable,
      ).toBe(7);
    });

    it('returns 404 for a nonexistent booking', async () => {
      await request(app.getHttpServer())
        .post(`/api/bookings/${BOOKING_ID}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`)
        .expect(404);
    });

    it('rejects sequential double cancellation without restoring inventory twice', async () => {
      const event = await createEvent('CANCEL-TWICE', { seatsAvailable: 7 });
      const booking = await createBooking(event, USER_A, 3);

      await request(app.getHttpServer())
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`)
        .expect(200);
      await request(app.getHttpServer())
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`)
        .expect(409);

      expect(
        (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
          .seatsAvailable,
      ).toBe(10);
    });

    it('restores inventory only once when cancellation requests race', async () => {
      const event = await createEvent('CANCEL-RACE', { seatsAvailable: 7 });
      const booking = await createBooking(event, USER_A, 3);
      const cancel = () =>
        request(app.getHttpServer())
          .post(`/api/bookings/${booking.id}/cancel`)
          .set('Authorization', `Bearer ${userAToken}`);

      const responses = await Promise.all([cancel(), cancel()]);

      expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
      expect(
        (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
          .seatsAvailable,
      ).toBe(10);
    });

    it('rolls back cancellation when inventory restoration would overflow', async () => {
      const event = await createEvent('CANCEL-OVERFLOW', {
        seatsAvailable: MAX_PG_INT,
      });
      const booking = await createBooking(event, USER_A, 1);

      await request(app.getHttpServer())
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`)
        .expect(400);

      expect(
        (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
          .seatsAvailable,
      ).toBe(MAX_PG_INT);
      const unchanged = await prisma.booking.findUniqueOrThrow({
        where: { id: booking.id },
      });
      expect(unchanged.status).toBe(BookingStatus.CONFIRMED);
      expect(unchanged.cancelledAt).toBeNull();
    });
  });
});
