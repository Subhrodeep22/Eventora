import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { BookingStatus, EventCategory, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MAX_PG_INT } from './events.constants';
import { EventsService } from './events.service';

describe('EventsService', () => {
  let service: EventsService;
  let prismaMock: {
    event: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
      delete: jest.Mock;
    };
    booking: {
      updateMany: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const laterFutureDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

  function buildEventRecord(overrides: Record<string, unknown> = {}) {
    return {
      id: '11111111-1111-4111-8111-111111111111',
      eventCode: 'EVT-2026-001',
      name: 'Rock Concert',
      venue: 'Main Arena',
      category: EventCategory.CONCERT,
      startsAt: futureDate,
      ticketPrice: new Prisma.Decimal('49.99'),
      seatsAvailable: 100,
      deletedAt: null,
      createdAt: new Date('2026-12-13T10:00:00.000Z'),
      updatedAt: new Date('2026-12-13T10:00:00.000Z'),
      ...overrides,
    };
  }

  beforeEach(async () => {
    prismaMock = {
      event: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn(),
      },
      booking: {
        updateMany: jest.fn(),
      },
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(prismaMock),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventsService,
        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    }).compile();

    service = module.get<EventsService>(EventsService);
  });

  describe('create', () => {
    const validCreateDto = {
      eventCode: 'EVT-2026-001',
      name: 'Rock Concert',
      venue: 'Main Arena',
      category: EventCategory.CONCERT,
      startsAt: futureDate.toISOString(),
      ticketPrice: 49.99,
      seatsAvailable: 100,
    };

    it('creates a future event successfully', async () => {
      const created = buildEventRecord();
      prismaMock.event.findUnique.mockResolvedValue(null);
      prismaMock.event.create.mockResolvedValue(created);

      const result = await service.create(validCreateDto);

      expect(prismaMock.event.create).toHaveBeenCalledTimes(1);
      expect(result).toEqual(created);
    });

    it('rejects creating an event in the past with BadRequestException', async () => {
      const pastDate = new Date(Date.now() - 60 * 60 * 1000).toISOString();

      await expect(
        service.create({
          ...validCreateDto,
          startsAt: pastDate,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prismaMock.event.create).not.toHaveBeenCalled();
    });

    it('rejects duplicate eventCode with ConflictException', async () => {
      prismaMock.event.findUnique.mockResolvedValue(buildEventRecord());
      prismaMock.event.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: '6.19.3',
        }),
      );

      await expect(service.create(validCreateDto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('translates concurrent P2002 eventCode conflict into ConflictException', async () => {
      prismaMock.event.findUnique.mockResolvedValue(null);
      prismaMock.event.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: '6.19.3',
        }),
      );

      await expect(service.create(validCreateDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('findAllUpcoming', () => {
    it('queries non-deleted future events sorted by startsAt ascending', async () => {
      const events = [
        buildEventRecord({ id: 'e1', startsAt: futureDate }),
        buildEventRecord({ id: 'e2', startsAt: laterFutureDate }),
      ];
      prismaMock.event.findMany.mockResolvedValue(events);

      const result = await service.findAllUpcoming();

      expect(result).toEqual(events);
      expect(prismaMock.event.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            deletedAt: null,
          }) as unknown,
          orderBy: { startsAt: 'asc' },
        }),
      );
    });
  });

  describe('search', () => {
    it('applies combined filters for upcoming non-deleted events', async () => {
      const events = [buildEventRecord()];
      prismaMock.event.findMany.mockResolvedValue(events);

      const result = await service.search({
        name: 'rock',
        venue: 'arena',
        category: EventCategory.CONCERT,
        startDate: futureDate.toISOString(),
        endDate: laterFutureDate.toISOString(),
        minPrice: 20,
        maxPrice: 100,
      });

      expect(result).toEqual(events);
      expect(prismaMock.event.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            deletedAt: null,
            category: EventCategory.CONCERT,
          }) as unknown,
          orderBy: { startsAt: 'asc' },
        }),
      );
    });

    it('rejects startDate after endDate with BadRequestException', async () => {
      await expect(
        service.search({
          startDate: laterFutureDate.toISOString(),
          endDate: futureDate.toISOString(),
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prismaMock.event.findMany).not.toHaveBeenCalled();
    });

    it('rejects minPrice greater than maxPrice with BadRequestException', async () => {
      await expect(
        service.search({
          minPrice: 100,
          maxPrice: 50,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prismaMock.event.findMany).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('updates an existing non-deleted event', async () => {
      const existing = buildEventRecord();
      const updated = buildEventRecord({ name: 'Updated Rock Concert' });
      prismaMock.event.findFirst.mockResolvedValue(existing);
      prismaMock.event.findUnique.mockResolvedValue(existing);
      prismaMock.event.update.mockResolvedValue(updated);

      const result = await service.update(existing.id, {
        name: 'Updated Rock Concert',
      });

      expect(result).toEqual(updated);
      expect(prismaMock.event.update).toHaveBeenCalledTimes(1);
    });

    it('succeeds when updating without changing existing eventCode', async () => {
      const existing = buildEventRecord();
      const updated = buildEventRecord({ venue: 'New Hall' });
      prismaMock.event.findFirst.mockResolvedValue(existing);
      prismaMock.event.findUnique.mockResolvedValue(existing);
      prismaMock.event.update.mockResolvedValue(updated);

      const result = await service.update(existing.id, {
        eventCode: existing.eventCode,
        venue: 'New Hall',
      });

      expect(result).toEqual(updated);
    });

    it('rejects duplicate eventCode belonging to another event with ConflictException', async () => {
      const existing = buildEventRecord();
      prismaMock.event.findFirst.mockResolvedValue(existing);
      prismaMock.event.findUnique.mockImplementation(
        ({ where }: { where: { id?: string; eventCode?: string } }) => {
          if (where.id === existing.id) {
            return Promise.resolve(existing);
          }
          if (where.eventCode === 'EVT-OTHER') {
            return Promise.resolve(
              buildEventRecord({ id: 'other-id', eventCode: 'EVT-OTHER' }),
            );
          }
          return Promise.resolve(null);
        },
      );
      prismaMock.event.update.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: '6.19.3',
        }),
      );

      await expect(
        service.update(existing.id, { eventCode: 'EVT-OTHER' }),
      ).rejects.toThrow(ConflictException);
    });

    it('throws NotFoundException when updating nonexistent or deleted event', async () => {
      prismaMock.event.findFirst.mockResolvedValue(null);
      prismaMock.event.findUnique.mockResolvedValue(null);

      await expect(
        service.update('00000000-0000-4000-8000-000000000000', {
          name: 'Missing',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('soft-deletes an existing event and cancels all confirmed bookings atomically', async () => {
      const existing = buildEventRecord();
      const softDeleted = buildEventRecord({ deletedAt: new Date() });
      prismaMock.event.findUnique.mockResolvedValue(existing);
      prismaMock.event.update.mockResolvedValue(softDeleted);
      prismaMock.booking.updateMany.mockResolvedValue({ count: 3 });

      const result = await service.remove(existing.id);

      expect(result.deletedAt).not.toBeNull();
      expect(prismaMock.event.delete).not.toHaveBeenCalled();
      const eventCalls = prismaMock.event.update.mock.calls as unknown as Array<
        [unknown]
      >;
      const eventUpdate = eventCalls[0]?.[0] as {
        where: { id: string; deletedAt: null };
        data: { deletedAt: unknown };
      };
      expect(eventUpdate.where).toEqual({ id: existing.id, deletedAt: null });
      expect(eventUpdate.data.deletedAt).toBeInstanceOf(Date);

      const bookingCalls = prismaMock.booking.updateMany.mock
        .calls as unknown as Array<[unknown]>;
      const bookingUpdate = bookingCalls[0]?.[0] as {
        where: { eventId: string; status: BookingStatus };
        data: { status: BookingStatus; cancelledAt: unknown };
      };
      expect(bookingUpdate.where).toEqual({
        eventId: existing.id,
        status: BookingStatus.CONFIRMED,
      });
      expect(bookingUpdate.data.status).toBe(BookingStatus.CANCELLED);
      expect(bookingUpdate.data.cancelledAt).toBeInstanceOf(Date);
    });

    it('rolls back event deletion if confirmed booking cancellation fails', async () => {
      const existing = buildEventRecord();
      prismaMock.event.findUnique.mockResolvedValue(existing);
      prismaMock.event.update.mockResolvedValue(existing);
      prismaMock.booking.updateMany.mockRejectedValue(
        new Error('cancellation transaction failure'),
      );

      await expect(service.remove(existing.id)).rejects.toThrow(
        'cancellation transaction failure',
      );
      expect(prismaMock.booking.updateMany).toHaveBeenCalledTimes(1);
    });

    it('preserves previously cancelled bookings and historical fields', async () => {
      const existing = buildEventRecord();
      const softDeleted = buildEventRecord({ deletedAt: new Date() });
      prismaMock.event.findUnique.mockResolvedValue(existing);
      prismaMock.event.update.mockResolvedValue(softDeleted);
      prismaMock.booking.updateMany.mockResolvedValue({ count: 2 });

      await service.remove(existing.id);

      const bookingCalls = prismaMock.booking.updateMany.mock
        .calls as unknown as Array<[unknown]>;
      const bookingUpdate = bookingCalls[0]?.[0] as {
        where: { eventId: string; status: BookingStatus };
        data: Record<string, unknown>;
      };
      expect(bookingUpdate.where.status).toBe(BookingStatus.CONFIRMED);
      expect(bookingUpdate.data).not.toHaveProperty('tickets');
      expect(bookingUpdate.data).not.toHaveProperty('unitPrice');
      expect(bookingUpdate.data).not.toHaveProperty('totalPrice');
    });

    it('throws NotFoundException when deleting nonexistent or already deleted event', async () => {
      prismaMock.event.findFirst.mockResolvedValue(null);
      prismaMock.event.findUnique.mockResolvedValue(null);

      await expect(
        service.remove('00000000-0000-4000-8000-000000000000'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('addSeats', () => {
    it('atomically increments seatsAvailable and returns updated event', async () => {
      const existing = buildEventRecord({ seatsAvailable: 100 });
      const updated = buildEventRecord({ seatsAvailable: 125 });
      prismaMock.event.findFirst.mockResolvedValue(existing);
      prismaMock.event.findUnique
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce(updated);
      prismaMock.event.update.mockResolvedValue(updated);
      prismaMock.event.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.addSeats(existing.id, { seats: 25 });

      expect(result.seatsAvailable).toBe(125);
    });

    it('prevents PostgreSQL integer overflow with BadRequestException', async () => {
      const nearLimit = buildEventRecord({ seatsAvailable: MAX_PG_INT - 5 });
      prismaMock.event.findFirst.mockResolvedValue(nearLimit);
      prismaMock.event.findUnique.mockResolvedValue(nearLimit);
      prismaMock.event.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.addSeats(nearLimit.id, { seats: 10 }),
      ).rejects.toThrow(BadRequestException);
      expect(prismaMock.event.update).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when adding seats to nonexistent or deleted event', async () => {
      prismaMock.event.findFirst.mockResolvedValue(null);
      prismaMock.event.findUnique.mockResolvedValue(null);
      prismaMock.event.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.addSeats('00000000-0000-4000-8000-000000000000', { seats: 5 }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
