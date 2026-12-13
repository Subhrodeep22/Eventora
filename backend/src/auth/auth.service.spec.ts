import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';

const TEST_JWT_SECRET = 'unit-test-jwt-secret';

describe('AuthService', () => {
  let authService: AuthService;
  let jwtService: JwtService;
  let prismaMock: {
    user: {
      findUnique: jest.Mock;
      create: jest.Mock<
        Promise<unknown>,
        [
          {
            data: Partial<Prisma.UserCreateInput> & { password?: string };
            select?: Record<string, boolean>;
          },
        ]
      >;
    };
  };

  beforeEach(async () => {
    prismaMock = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn<
          Promise<unknown>,
          [
            {
              data: Partial<Prisma.UserCreateInput> & { password?: string };
              select?: Record<string, boolean>;
            },
          ]
        >(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      imports: [
        JwtModule.register({
          secret: TEST_JWT_SECRET,
          signOptions: { expiresIn: '1d' },
        }),
      ],
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
    jwtService = module.get<JwtService>(JwtService);
  });

  describe('register', () => {
    const validInput: RegisterDto = {
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: 'StrongPassword123!',
    };

    it('registers a new user and returns the safe user profile with valid createdAt', async () => {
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
      expect(result.createdAt).toBeInstanceOf(Date);
      expect(Number.isNaN(result.createdAt.getTime())).toBe(false);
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
      prismaMock.user.create.mockImplementation(({ data, select }) => {
        const fullRecord: Record<string, unknown> = {
          id: 'user-uuid-1',
          name: data.name ?? validInput.name,
          email: data.email ?? validInput.email,
          passwordHash: data.passwordHash ?? '$2b$10$mockhashedpasswordvalue',
          role: data.role ?? Role.USER,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        if (select) {
          return Promise.resolve(
            Object.fromEntries(
              Object.entries(fullRecord).filter(([key]) => select[key]),
            ),
          );
        }
        return Promise.resolve(fullRecord);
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

    it('translates concurrent P2002 unique constraint violation into ConflictException', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);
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

  describe('login', () => {
    const rawPassword = 'StrongPassword123!';
    const storedCreatedAt = new Date('2026-12-13T10:00:00.000Z');

    async function createStoredUser(role: Role = Role.USER) {
      const passwordHash = await bcrypt.hash(rawPassword, 10);
      return {
        id: 'user-uuid-1',
        name: 'Alice Johnson',
        email: 'alice@example.com',
        passwordHash,
        role,
        createdAt: storedCreatedAt,
        updatedAt: storedCreatedAt,
      };
    }

    it('logs in with valid credentials and returns accessToken and safe user profile', async () => {
      const storedUser = await createStoredUser(Role.USER);
      prismaMock.user.findUnique.mockResolvedValue(storedUser);

      const result = await authService.login({
        email: 'alice@example.com',
        password: rawPassword,
      });

      expect(typeof result.accessToken).toBe('string');
      expect(result.accessToken.length).toBeGreaterThan(0);
      expect(result.user).toMatchObject({
        id: storedUser.id,
        name: storedUser.name,
        email: storedUser.email,
        role: Role.USER,
        createdAt: storedCreatedAt,
      });
      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result.user).not.toHaveProperty('password');
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('returns a valid signed JWT containing the user id and role', async () => {
      const storedUser = await createStoredUser(Role.ADMIN);
      prismaMock.user.findUnique.mockResolvedValue(storedUser);

      const result = await authService.login({
        email: 'alice@example.com',
        password: rawPassword,
      });

      const payload = await jwtService.verifyAsync<{
        sub: string;
        role: Role;
      }>(result.accessToken, {
        secret: TEST_JWT_SECRET,
      });

      expect(payload.sub).toBe(storedUser.id);
      expect(payload.role).toBe(Role.ADMIN);
    });

    it('rejects incorrect password with UnauthorizedException', async () => {
      const storedUser = await createStoredUser();
      prismaMock.user.findUnique.mockResolvedValue(storedUser);

      await expect(
        authService.login({
          email: 'alice@example.com',
          password: 'WrongPassword123!',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rejects nonexistent email with UnauthorizedException', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);

      await expect(
        authService.login({
          email: 'nobody@example.com',
          password: rawPassword,
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('returns the same generic error message for incorrect password and nonexistent email', async () => {
      const storedUser = await createStoredUser();

      prismaMock.user.findUnique.mockResolvedValueOnce(storedUser);
      let wrongPasswordError: UnauthorizedException | undefined;
      try {
        await authService.login({
          email: 'alice@example.com',
          password: 'WrongPassword123!',
        });
      } catch (err) {
        wrongPasswordError = err as UnauthorizedException;
      }

      prismaMock.user.findUnique.mockResolvedValueOnce(null);
      let missingUserError: UnauthorizedException | undefined;
      try {
        await authService.login({
          email: 'nobody@example.com',
          password: rawPassword,
        });
      } catch (err) {
        missingUserError = err as UnauthorizedException;
      }

      expect(wrongPasswordError).toBeInstanceOf(UnauthorizedException);
      expect(missingUserError).toBeInstanceOf(UnauthorizedException);
      expect(wrongPasswordError!.message).toBe(missingUserError!.message);
    });

    it('rejects passwords exceeding bcrypt 72-byte limit including a valid 72-byte prefix with appended suffix', async () => {
      const seventyTwoBytePassword = 'a'.repeat(72);
      const seventyTwoByteHash = await bcrypt.hash(seventyTwoBytePassword, 10);
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'user-uuid-1',
        name: 'Alice Johnson',
        email: 'alice@example.com',
        passwordHash: seventyTwoByteHash,
        role: Role.USER,
        createdAt: storedCreatedAt,
        updatedAt: storedCreatedAt,
      });

      await expect(
        authService.login({
          email: 'alice@example.com',
          password: `${seventyTwoBytePassword}suffix`,
        }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
