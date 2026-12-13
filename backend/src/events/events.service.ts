import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, Event, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AddSeatsDto } from './dto/add-seats.dto';
import { CreateEventDto } from './dto/create-event.dto';
import { SearchEventsDto } from './dto/search-events.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { MAX_INT } from './events.constants';

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllUpcoming(): Promise<Event[]> {
    return this.prisma.event.findMany({
      where: {
        startsAt: {
          gt: new Date(),
        },
        deletedAt: null,
      },
      orderBy: {
        startsAt: 'asc',
      },
    });
  }

  async search(dto: SearchEventsDto): Promise<Event[]> {
    if (
      dto.minPrice !== undefined &&
      dto.maxPrice !== undefined &&
      dto.minPrice > dto.maxPrice
    ) {
      throw new BadRequestException(
        'Minimum price cannot exceed maximum price',
      );
    }

    if (
      dto.startDate &&
      dto.endDate &&
      new Date(dto.startDate) > new Date(dto.endDate)
    ) {
      throw new BadRequestException('Start date cannot be later than end date');
    }

    const where: Prisma.EventWhereInput = {
      deletedAt: null,
      startsAt: {
        gt: new Date(),
      },
    };

    if (dto.name) {
      where.name = {
        contains: dto.name,
        mode: 'insensitive',
      };
    }

    if (dto.venue) {
      where.venue = {
        contains: dto.venue,
        mode: 'insensitive',
      };
    }

    if (dto.category) {
      where.category = dto.category;
    }

    const priceFilter: Prisma.DecimalFilter = {};

    if (dto.minPrice !== undefined) {
      priceFilter.gte = new Prisma.Decimal(dto.minPrice);
    }

    if (dto.maxPrice !== undefined) {
      priceFilter.lte = new Prisma.Decimal(dto.maxPrice);
    }

    if (dto.minPrice !== undefined || dto.maxPrice !== undefined) {
      where.ticketPrice = priceFilter;
    }

    const dateFilter: Prisma.DateTimeFilter = {
      gt: new Date(),
    };

    if (dto.startDate) {
      dateFilter.gte = new Date(dto.startDate);
    }

    if (dto.endDate) {
      dateFilter.lte = new Date(dto.endDate);
    }

    where.startsAt = dateFilter;

    return this.prisma.event.findMany({
      where,
      orderBy: {
        startsAt: 'asc',
      },
    });
  }

  async create(dto: CreateEventDto): Promise<Event> {
    const startsAt = new Date(dto.startsAt);

    if (Number.isNaN(startsAt.getTime()) || startsAt <= new Date()) {
      throw new BadRequestException('Event must start in the future');
    }

    try {
      return await this.prisma.event.create({
        data: {
          eventCode: dto.eventCode,
          name: dto.name,
          venue: dto.venue,
          category: dto.category,
          startsAt,
          ticketPrice: new Prisma.Decimal(dto.ticketPrice),
          seatsAvailable: dto.seatsAvailable,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Event code already exists');
      }

      throw error;
    }
  }

  async update(id: string, dto: UpdateEventDto): Promise<Event> {
    const existingEvent = await this.prisma.event.findUnique({
      where: { id },
    });

    if (!existingEvent || existingEvent.deletedAt) {
      throw new NotFoundException('Event not found');
    }

    const data: Prisma.EventUpdateInput = {};

    if (dto.eventCode !== undefined) {
      data.eventCode = dto.eventCode;
    }

    if (dto.name !== undefined) {
      data.name = dto.name;
    }

    if (dto.venue !== undefined) {
      data.venue = dto.venue;
    }

    if (dto.category !== undefined) {
      data.category = dto.category;
    }

    if (dto.startsAt !== undefined) {
      const startsAt = new Date(dto.startsAt);

      if (Number.isNaN(startsAt.getTime()) || startsAt <= new Date()) {
        throw new BadRequestException('Event must start in the future');
      }

      data.startsAt = startsAt;
    }

    if (dto.ticketPrice !== undefined) {
      data.ticketPrice = new Prisma.Decimal(dto.ticketPrice);
    }

    try {
      return await this.prisma.event.update({
        where: {
          id,
          deletedAt: null,
        },
        data,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw new ConflictException('Event code already exists');
        }

        if (error.code === 'P2025') {
          throw new NotFoundException('Event not found');
        }
      }

      throw error;
    }
  }

  async remove(id: string): Promise<Event> {
    return this.prisma.$transaction(async (tx) => {
      const existingEvent = await tx.event.findUnique({
        where: { id },
      });

      if (!existingEvent || existingEvent.deletedAt) {
        throw new NotFoundException('Event not found');
      }

      try {
        const deletedEvent = await tx.event.update({
          where: {
            id,
            deletedAt: null,
          },
          data: {
            deletedAt: new Date(),
          },
        });

        await tx.booking.updateMany({
          where: {
            eventId: id,
            status: BookingStatus.CONFIRMED,
          },
          data: {
            status: BookingStatus.CANCELLED,
            cancelledAt: new Date(),
          },
        });

        return deletedEvent;
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2025'
        ) {
          throw new NotFoundException('Event not found');
        }

        throw error;
      }
    });
  }

  async addSeats(id: string, dto: AddSeatsDto): Promise<Event> {
    if (!Number.isInteger(dto.seats) || dto.seats <= 0 || dto.seats > MAX_INT) {
      throw new BadRequestException('Invalid seat quantity');
    }

    const existingEvent = await this.prisma.event.findUnique({
      where: { id },
    });

    if (!existingEvent || existingEvent.deletedAt) {
      throw new NotFoundException('Event not found');
    }

    const result = await this.prisma.event.updateMany({
      where: {
        id,
        deletedAt: null,
        seatsAvailable: {
          lte: MAX_INT - dto.seats,
        },
      },
      data: {
        seatsAvailable: {
          increment: dto.seats,
        },
      },
    });

    if (result.count === 0) {
      const event = await this.prisma.event.findUnique({
        where: { id },
      });

      if (!event || event.deletedAt) {
        throw new NotFoundException('Event not found');
      }

      throw new BadRequestException(
        'Seat count would exceed the maximum allowed value',
      );
    }

    const updatedEvent = await this.prisma.event.findUnique({
      where: { id },
    });

    if (!updatedEvent || updatedEvent.deletedAt) {
      throw new NotFoundException('Event not found');
    }

    return updatedEvent;
  }
}
