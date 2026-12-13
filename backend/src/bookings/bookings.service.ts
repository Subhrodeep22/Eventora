import { Injectable, NotImplementedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BookTicketsDto } from './dto/book-tickets.dto';

export type BookingWithEvent = Prisma.BookingGetPayload<{
  include: { event: true };
}>;

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  // eslint-disable-next-line @typescript-eslint/require-await
  async book(
    eventId: string,
    userId: string,
    dto: BookTicketsDto,
  ): Promise<BookingWithEvent> {
    void this.prisma;
    void eventId;
    void userId;
    void dto;
    throw new NotImplementedException('book is not implemented yet');
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  async findMyBookings(userId: string): Promise<BookingWithEvent[]> {
    void this.prisma;
    void userId;
    throw new NotImplementedException('findMyBookings is not implemented yet');
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  async cancel(bookingId: string, userId: string): Promise<BookingWithEvent> {
    void this.prisma;
    void bookingId;
    void userId;
    throw new NotImplementedException('cancel is not implemented yet');
  }
}
