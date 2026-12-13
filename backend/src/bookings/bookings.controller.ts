import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { BookTicketsDto } from './dto/book-tickets.dto';
import { BookingWithEvent, BookingsService } from './bookings.service';

@Controller()
@UseGuards(JwtAuthGuard)
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post('events/:id/book')
  book(
    @Param('id', ParseUUIDPipe) eventId: string,
    @Body() bookTicketsDto: BookTicketsDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<BookingWithEvent> {
    return this.bookingsService.book(eventId, user.userId, bookTicketsDto);
  }

  @Get('bookings/me')
  findMyBookings(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<BookingWithEvent[]> {
    return this.bookingsService.findMyBookings(user.userId);
  }

  @Post('bookings/:id/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(
    @Param('id', ParseUUIDPipe) bookingId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<BookingWithEvent> {
    return this.bookingsService.cancel(bookingId, user.userId);
  }
}
