import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { BookingStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BookTicketsDto } from './dto/book-tickets.dto';

const MAX_INT = 2147483647;

export type BookingWithEvent = Prisma.BookingGetPayload<{
  include: { event: true };
}>;

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async book(
    eventId: string,
    userId: string,
    dto: BookTicketsDto,
  ): Promise<BookingWithEvent> {
    if (
      !Number.isInteger(dto.tickets) ||
      dto.tickets <= 0 ||
      dto.tickets > MAX_INT
    ) {
      throw new BadRequestException('Invalid ticket quantity');
    }

    return this.prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({
        where: { id: eventId },
      });

      if (!event || event.deletedAt) {
        throw new NotFoundException('Event not found');
      }

      if (event.startsAt <= new Date()) {
        throw new BadRequestException('Event has already started');
      }

      if (event.seatsAvailable < dto.tickets) {
        throw new ConflictException('Insufficient available seats');
      }

      let reservedEvent;

      try {
        reservedEvent = await tx.event.update({
          where: {
            id: eventId,
            deletedAt: null,
            startsAt: {
              gt: new Date(),
            },
            seatsAvailable: {
              gte: dto.tickets,
            },
          },
          data: {
            seatsAvailable: {
              decrement: dto.tickets,
            },
          },
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2025'
        ) {
          const currentEvent = await tx.event.findUnique({
            where: { id: eventId },
          });

          if (!currentEvent || currentEvent.deletedAt) {
            throw new NotFoundException('Event not found');
          }

          if (currentEvent.startsAt <= new Date()) {
            throw new BadRequestException('Event has already started');
          }

          throw new ConflictException('Insufficient available seats');
        }

        throw error;
      }

      const unitPrice = reservedEvent.ticketPrice;
      const totalPrice = unitPrice.mul(dto.tickets);

      return tx.booking.create({
        data: {
          eventId,
          userId,
          tickets: dto.tickets,
          unitPrice,
          totalPrice,
          status: BookingStatus.CONFIRMED,
        },
        include: {
          event: true,
        },
      });
    });
  }

  async findMyBookings(userId: string): Promise<BookingWithEvent[]> {
    return this.prisma.booking.findMany({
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
  }

  async cancel(bookingId: string, userId: string): Promise<BookingWithEvent> {
    return this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: {
          id: bookingId,
        },
        include: {
          event: true,
        },
      });

      if (!booking) {
        throw new NotFoundException('Booking not found');
      }

      if (booking.userId !== userId) {
        throw new ForbiddenException(
          'You cannot cancel another user’s booking',
        );
      }

      if (booking.status === BookingStatus.CANCELLED) {
        throw new ConflictException('Booking is already cancelled');
      }

      if (booking.event.startsAt <= new Date()) {
        throw new ConflictException('Event has already started');
      }

      try {
        await tx.event.update({
          where: {
            id: booking.eventId,
            deletedAt: null,
          },
          data: {
            seatsAvailable: {
              increment: 0,
            },
          },
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2025'
        ) {
          throw new NotFoundException('Event not found');
        }
        throw error;
      }

      const cancellation = await tx.booking.updateMany({
        where: {
          id: bookingId,
          userId,
          status: BookingStatus.CONFIRMED,
        },
        data: {
          status: BookingStatus.CANCELLED,
          cancelledAt: new Date(),
        },
      });

      if (cancellation.count === 0) {
        throw new ConflictException('Booking is already cancelled');
      }

      try {
        await tx.event.update({
          where: {
            id: booking.eventId,
            startsAt: {
              gt: new Date(),
            },
            seatsAvailable: {
              lte: MAX_INT - booking.tickets,
            },
          },
          data: {
            seatsAvailable: {
              increment: booking.tickets,
            },
          },
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2025'
        ) {
          const event = await tx.event.findUnique({
            where: {
              id: booking.eventId,
            },
          });

          if (!event) {
            throw new NotFoundException('Event not found');
          }

          if (event.startsAt <= new Date()) {
            throw new ConflictException('Event has already started');
          }

          throw new BadRequestException(
            'Seat count would exceed the maximum allowed value',
          );
        }

        throw error;
      }

      return tx.booking.findUniqueOrThrow({
        where: {
          id: bookingId,
        },
        include: {
          event: true,
        },
      });
    });
  }
}
