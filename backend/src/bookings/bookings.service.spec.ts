import { Test, TestingModule } from '@nestjs/testing';
import { BookingStatus, EventCategory, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BookingsService, BookingWithEvent } from './bookings.service';

describe('BookingsService', () => {
  let service: BookingsService;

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
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        {
          provide: PrismaService,
          useValue: {},
        },
      ],
    }).compile();

    service = module.get<BookingsService>(BookingsService);
  });

  it('creates a booking with its event details and persisted price values', async () => {
    await expect(
      service.book(eventId, userId, { tickets: 2 }),
    ).resolves.toEqual(booking);
  });

  it('returns the authenticated user booking history with event details', async () => {
    await expect(service.findMyBookings(userId)).resolves.toEqual([booking]);
  });

  it('returns the cancelled booking and its event details', async () => {
    const cancelledBooking: BookingWithEvent = {
      ...booking,
      status: BookingStatus.CANCELLED,
      cancelledAt: new Date('2026-12-14T11:00:00.000Z'),
    };

    await expect(service.cancel(bookingId, userId)).resolves.toEqual(
      cancelledBooking,
    );
  });
});
