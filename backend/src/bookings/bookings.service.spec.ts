import { Test, TestingModule } from '@nestjs/testing';
import { BookingStatus, EventCategory, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BookingsService, BookingWithEvent } from './bookings.service';

describe('BookingsService', () => {
  let service: BookingsService;

  const anyDate = expect.any(Date) as unknown;

  const prismaMock = {
    event: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    booking: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const userId = '00000000-0000-4000-8000-000000000001';
  const eventId = '00000000-0000-4000-8000-000000000010';
  const bookingId = '00000000-0000-4000-8000-000000000020';

  const event = {
    id: eventId,
    eventCode: 'BOOK-UNIT-001',
    name: 'Unit Test Concert',
    venue: 'Test Hall',
    category: EventCategory.CONCERT,
    startsAt: new Date('2099-06-01T18:00:00.000Z'),
    ticketPrice: new Prisma.Decimal('19.95'),
    seatsAvailable: 8,
    deletedAt: null,
    createdAt: new Date('2026-12-13T10:00:00.000Z'),
    updatedAt: new Date('2026-12-13T10:00:00.000Z'),
  };

  const booking: BookingWithEvent = {
    id: bookingId,
    eventId,
    userId,
    tickets: 2,
    unitPrice: new Prisma.Decimal('19.95'),
    totalPrice: new Prisma.Decimal('39.90'),
    status: BookingStatus.CONFIRMED,
    bookedAt: new Date('2026-12-13T11:00:00.000Z'),
    cancelledAt: null,
    event,
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    prismaMock.$transaction.mockImplementation(
      async (callback: (tx: typeof prismaMock) => Promise<unknown>) =>
        callback(prismaMock),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    }).compile();

    service = module.get<BookingsService>(BookingsService);
  });

  it('creates a booking with its event details and persisted price values', async () => {
    const availableEvent = {
      ...event,
      seatsAvailable: 10,
    };

    prismaMock.event.findUnique.mockResolvedValue(availableEvent);
    prismaMock.event.update.mockResolvedValue(event);
    prismaMock.booking.create.mockResolvedValue(booking);

    await expect(
      service.book(eventId, userId, { tickets: 2 }),
    ).resolves.toEqual(booking);

    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);

    expect(prismaMock.event.update).toHaveBeenCalledWith({
      where: {
        id: eventId,
        deletedAt: null,
        startsAt: {
          gt: anyDate,
        },
        seatsAvailable: {
          gte: 2,
        },
      },
      data: {
        seatsAvailable: {
          decrement: 2,
        },
      },
    });

    expect(prismaMock.booking.create).toHaveBeenCalledWith({
      data: {
        eventId,
        userId,
        tickets: 2,
        unitPrice: new Prisma.Decimal('19.95'),
        totalPrice: new Prisma.Decimal('39.90'),
        status: BookingStatus.CONFIRMED,
      },
      include: {
        event: true,
      },
    });
  });

  it('returns the authenticated user booking history with event details', async () => {
    prismaMock.booking.findMany.mockResolvedValue([booking]);

    await expect(service.findMyBookings(userId)).resolves.toEqual([booking]);

    expect(prismaMock.booking.findMany).toHaveBeenCalledWith({
      where: {
        userId,
      },
      include: {
        event: true,
      },
      orderBy: {
        bookedAt: 'desc',
      },
    });
  });

  it('returns the cancelled booking and its event details', async () => {
    const restoredEvent = {
      ...event,
      seatsAvailable: 10,
    };

    const cancelledBooking: BookingWithEvent = {
      ...booking,
      status: BookingStatus.CANCELLED,
      cancelledAt: new Date('2026-12-14T11:00:00.000Z'),
      event: restoredEvent,
    };

    prismaMock.booking.findUnique.mockResolvedValue(booking);
    prismaMock.booking.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.event.update.mockResolvedValue(restoredEvent);
    prismaMock.booking.findUniqueOrThrow.mockResolvedValue(cancelledBooking);

    await expect(service.cancel(bookingId, userId)).resolves.toEqual(
      cancelledBooking,
    );

    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);

    expect(prismaMock.booking.updateMany).toHaveBeenCalledWith({
      where: {
        id: bookingId,
        userId,
        status: BookingStatus.CONFIRMED,
      },
      data: {
        status: BookingStatus.CANCELLED,
        cancelledAt: anyDate,
      },
    });

    expect(prismaMock.event.update).toHaveBeenCalledWith({
      where: {
        id: eventId,
        startsAt: {
          gt: anyDate,
        },
        seatsAvailable: {
          lte: 2147483647 - booking.tickets,
        },
      },
      data: {
        seatsAvailable: {
          increment: booking.tickets,
        },
      },
    });

    expect(prismaMock.booking.findUniqueOrThrow).toHaveBeenCalledWith({
      where: {
        id: bookingId,
      },
      include: {
        event: true,
      },
    });
  });
});
