import { Injectable, NotImplementedException } from '@nestjs/common';
import { Event } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AddSeatsDto } from './dto/add-seats.dto';
import { CreateEventDto } from './dto/create-event.dto';
import { SearchEventsDto } from './dto/search-events.dto';
import { UpdateEventDto } from './dto/update-event.dto';

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  // eslint-disable-next-line @typescript-eslint/require-await
  async findAllUpcoming(): Promise<Event[]> {
    void this.prisma;
    throw new NotImplementedException('findAllUpcoming is not implemented yet');
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  async search(dto: SearchEventsDto): Promise<Event[]> {
    void this.prisma;
    void dto;
    throw new NotImplementedException('search is not implemented yet');
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  async create(dto: CreateEventDto): Promise<Event> {
    void this.prisma;
    void dto;
    throw new NotImplementedException('create is not implemented yet');
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  async update(id: string, dto: UpdateEventDto): Promise<Event> {
    void this.prisma;
    void id;
    void dto;
    throw new NotImplementedException('update is not implemented yet');
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  async remove(id: string): Promise<Event> {
    void this.prisma;
    void id;
    throw new NotImplementedException('remove is not implemented yet');
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  async addSeats(id: string, dto: AddSeatsDto): Promise<Event> {
    void this.prisma;
    void id;
    void dto;
    throw new NotImplementedException('addSeats is not implemented yet');
  }
}
