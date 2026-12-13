import { Injectable, NotImplementedException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';

export interface RegisteredUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: Date;
  updatedAt?: Date;
}

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  // eslint-disable-next-line @typescript-eslint/require-await
  async register(dto: RegisterDto): Promise<RegisteredUser> {
    void this.prisma;
    void dto;
    throw new NotImplementedException('Registration is not implemented yet');
  }
}
