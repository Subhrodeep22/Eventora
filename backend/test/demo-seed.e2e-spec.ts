import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { BookingStatus, Prisma } from '@prisma/client';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';
import { DEMO_EVENT_CODES, seedDemoEvents } from '../src/prisma/seed-demo';

describe('Demo event seed (isolated test database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = moduleFixture.get<PrismaService>(PrismaService);
  });

  beforeEach(async () => {
    await prisma.booking.deleteMany({
      where: { event: { eventCode: { startsWith: 'DEMO-EVT-' } } },
    });
    await prisma.event.deleteMany({
      where: { eventCode: { in: [...DEMO_EVENT_CODES] } },
    });
    await prisma.user.deleteMany({
      where: { email: 'demo-seed-test@example.com' },
    });
  });

  afterAll(async () => {
    await prisma.booking.deleteMany({
      where: { event: { eventCode: { startsWith: 'DEMO-EVT-' } } },
    });
    await prisma.event.deleteMany({
      where: { eventCode: { in: [...DEMO_EVENT_CODES] } },
    });
    await prisma.user.deleteMany({
      where: { email: 'demo-seed-test@example.com' },
    });
    await app.close();
  });

  it('is idempotent and preserves inventory and bookings', async () => {
    const first = await seedDemoEvents(prisma);

    expect(first).toEqual({ requested: 12, created: 12 });

    const demoEvent = await prisma.event.findFirst({
      where: { eventCode: DEMO_EVENT_CODES[0] },
    });
    expect(demoEvent).not.toBeNull();

    await prisma.event.update({
      where: { id: demoEvent!.id },
      data: { seatsAvailable: 7 },
    });

    const user = await prisma.user.create({
      data: {
        name: 'Demo Seed Test',
        email: 'demo-seed-test@example.com',
        passwordHash: 'not-a-real-password',
      },
    });

    await prisma.booking.create({
      data: {
        eventId: demoEvent!.id,
        userId: user.id,
        tickets: 2,
        unitPrice: new Prisma.Decimal('899.00'),
        totalPrice: new Prisma.Decimal('1798.00'),
        status: BookingStatus.CONFIRMED,
      },
    });

    const second = await seedDemoEvents(prisma);

    expect(second).toEqual({ requested: 12, created: 0 });

    const count = await prisma.event.count({
      where: { eventCode: { in: [...DEMO_EVENT_CODES] } },
    });
    expect(count).toBe(12);

    const preservedEvent = await prisma.event.findUnique({
      where: { id: demoEvent!.id },
      include: { bookings: true },
    });

    expect(preservedEvent?.seatsAvailable).toBe(7);
    expect(preservedEvent?.bookings).toHaveLength(1);
  });
});
