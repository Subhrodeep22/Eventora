import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Event, Role } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AddSeatsDto } from './dto/add-seats.dto';
import { CreateEventDto } from './dto/create-event.dto';
import { SearchEventsDto } from './dto/search-events.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { EventsService } from './events.service';

@Controller('events')
@UseGuards(JwtAuthGuard, RolesGuard)
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  findAllUpcoming(): Promise<Event[]> {
    return this.eventsService.findAllUpcoming();
  }

  // Static search route is declared before parameterized :id routes
  @Get('search')
  search(@Query() searchEventsDto: SearchEventsDto): Promise<Event[]> {
    return this.eventsService.search(searchEventsDto);
  }

  @Post()
  @Roles(Role.ADMIN)
  create(@Body() createEventDto: CreateEventDto): Promise<Event> {
    return this.eventsService.create(createEventDto);
  }

  @Put(':id')
  @Roles(Role.ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateEventDto: UpdateEventDto,
  ): Promise<Event> {
    return this.eventsService.update(id, updateEventDto);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<Event> {
    return this.eventsService.remove(id);
  }

  @Post(':id/add-seats')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN)
  addSeats(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() addSeatsDto: AddSeatsDto,
  ): Promise<Event> {
    return this.eventsService.addSeats(id, addSeatsDto);
  }
}
