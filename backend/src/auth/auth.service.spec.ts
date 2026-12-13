import { ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';

describe('AuthService - register', () => {
  let authService: AuthService;
  let prismaMock: {
    user: {
      findUnique: jest.Mock;
      create: jest.Mock<
        Promise<unknown>,
        [{ data: Partial<Prisma.UserCreateInput> & { password?: string } }]
      >;
    };
  };

  beforeEach(async () => {
    prismaMock = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn<
          Promise<unknown>,
          [{ data: Partial<Prisma.UserCreateInput> & { password?: string } }]
        >(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
  });

  const validInput: RegisterDto = {
    name: 'Alice Johnson',
    email: 'alice@example.com',
    password: 'StrongPassword123!',
  };

  it('registers a new user and returns the safe user profile', async () => {
    const createdAt = new Date('2026-12-13T10:00:00.000Z');
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.create.mockImplementation(
      ({ data }: { data: Prisma.UserCreateInput }) =>
        Promise.resolve({
          id: 'user-uuid-1',
          name: data.name,
          email: data.email,
          passwordHash: data.passwordHash,
          role: data.role ?? Role.USER,
          createdAt,
          updatedAt: createdAt,
        }),
    );

    const result = await authService.register(validInput);

    expect(prismaMock.user.create).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({
      id: 'user-uuid-1',
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: Role.USER,
      createdAt,
    });
  });

  it('hashes the password with bcrypt before storing', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.create.mockImplementation(
      ({ data }: { data: Prisma.UserCreateInput }) =>
        Promise.resolve({
          id: 'user-uuid-1',
          name: data.name,
          email: data.email,
          passwordHash: data.passwordHash,
          role: Role.USER,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
    );

    await authService.register(validInput);

    const createArgs = prismaMock.user.create.mock.calls[0][0];
    expect(createArgs.data.password).toBeUndefined();
    expect(createArgs.data.passwordHash).toBeDefined();
    expect(createArgs.data.passwordHash).not.toBe(validInput.password);
    const isMatch = await bcrypt.compare(
      validInput.password,
      createArgs.data.passwordHash!,
    );
    expect(isMatch).toBe(true);
  });

  it('excludes passwordHash and password from the returned response', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.create.mockResolvedValue({
      id: 'user-uuid-1',
      name: validInput.name,
      email: validInput.email,
      passwordHash: '$2b$10$mockhashedpasswordvalue',
      role: Role.USER,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await authService.register(validInput);

    expect(result).not.toHaveProperty('passwordHash');
    expect(result).not.toHaveProperty('password');
  });

  it('rejects duplicate email registration with ConflictException', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'existing-user-id',
      email: validInput.email,
    });
    prismaMock.user.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '6.19.3',
      }),
    );

    await expect(authService.register(validInput)).rejects.toThrow(
      ConflictException,
    );
  });

  it('assigns the USER role to new users even if a role field is injected', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.create.mockImplementation(
      ({ data }: { data: Prisma.UserCreateInput }) =>
        Promise.resolve({
          id: 'user-uuid-1',
          name: data.name,
          email: data.email,
          passwordHash: data.passwordHash,
          role: data.role ?? Role.USER,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
    );

    const payloadWithAdminRole = {
      ...validInput,
      role: Role.ADMIN,
    } as unknown as RegisterDto;

    const result = await authService.register(payloadWithAdminRole);

    const createArgs = prismaMock.user.create.mock.calls[0][0];
    expect(createArgs.data.role ?? Role.USER).toBe(Role.USER);
    expect(createArgs.data.role).not.toBe(Role.ADMIN);
    expect(result.role).toBe(Role.USER);
  });
});
