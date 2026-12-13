import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

interface SafeUserBody {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

interface LoginResponseBody {
  accessToken: string;
  user: SafeUserBody;
}

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwtService: JwtService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = moduleFixture.get<PrismaService>(PrismaService);
    jwtService = moduleFixture.get<JwtService>(JwtService);
  });

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await app.close();
  });

  const validPayload = {
    name: 'Alice Johnson',
    email: 'alice@example.com',
    password: 'StrongPassword123!',
  };

  describe('POST /api/auth/register', () => {
    it('creates a USER with hashed password, excludes passwordHash, and returns valid createdAt', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send(validPayload)
        .expect(201);

      const body = response.body as SafeUserBody;
      expect(body).toMatchObject({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: Role.USER,
      });
      expect(body).toHaveProperty('id');
      expect(typeof body.createdAt).toBe('string');
      expect(Number.isNaN(Date.parse(body.createdAt))).toBe(false);
      expect(body).not.toHaveProperty('passwordHash');
      expect(body).not.toHaveProperty('password');

      const storedUser = await prisma.user.findUnique({
        where: { email: 'alice@example.com' },
      });
      expect(storedUser).not.toBeNull();
      expect(storedUser!.role).toBe(Role.USER);
      expect(storedUser!.passwordHash).not.toBe(validPayload.password);
      expect(
        await bcrypt.compare(validPayload.password, storedUser!.passwordHash),
      ).toBe(true);
    });

    it('rejects duplicate email with 409 Conflict', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send(validPayload)
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          ...validPayload,
          email: 'ALICE@example.com',
        })
        .expect(409);
    });

    it('handles concurrent registration requests with the same email returning one 201 and one 409', async () => {
      const [first, second] = await Promise.all([
        request(app.getHttpServer())
          .post('/api/auth/register')
          .send(validPayload),
        request(app.getHttpServer())
          .post('/api/auth/register')
          .send(validPayload),
      ]);

      const statuses = [first.status, second.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);

      const userCount = await prisma.user.count({
        where: { email: validPayload.email },
      });
      expect(userCount).toBe(1);
    });

    it('rejects invalid registration input with 400 Bad Request', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          name: '   ',
          email: 'not-an-email',
          password: 'short',
        })
        .expect(400);

      const userCount = await prisma.user.count();
      expect(userCount).toBe(0);
    });

    it('rejects ASCII passwords exceeding bcrypt 72-byte limit', async () => {
      const seventyThreeBytePassword = 'a'.repeat(73);

      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          ...validPayload,
          password: seventyThreeBytePassword,
        })
        .expect(400);

      const userCount = await prisma.user.count();
      expect(userCount).toBe(0);
    });

    it('rejects multibyte Unicode passwords exceeding bcrypt 72-byte limit', async () => {
      // 19 * 4-byte emoji = 76 UTF-8 bytes (38 UTF-16 code units, < 72 chars)
      const multibyteOverLimit = '🔒'.repeat(19);

      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          ...validPayload,
          password: multibyteOverLimit,
        })
        .expect(400);

      const userCount = await prisma.user.count();
      expect(userCount).toBe(0);
    });

    it('rejects client-supplied ADMIN role', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          ...validPayload,
          role: Role.ADMIN,
        })
        .expect(400);

      const adminUsers = await prisma.user.findMany({
        where: { role: Role.ADMIN },
      });
      expect(adminUsers).toHaveLength(0);
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in with valid credentials and returns a signed JWT with user id, role, and safe profile', async () => {
      const registerResponse = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send(validPayload)
        .expect(201);
      const registered = registerResponse.body as SafeUserBody;

      const loginResponse = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'ALICE@example.com',
          password: validPayload.password,
        })
        .expect(200);

      const body = loginResponse.body as LoginResponseBody;
      expect(typeof body.accessToken).toBe('string');
      expect(body.accessToken.length).toBeGreaterThan(0);
      expect(body.user).toMatchObject({
        id: registered.id,
        name: validPayload.name,
        email: validPayload.email,
        role: Role.USER,
      });
      expect(body.user).not.toHaveProperty('passwordHash');
      expect(body.user).not.toHaveProperty('password');
      expect(body).not.toHaveProperty('passwordHash');

      const decoded = await jwtService.verifyAsync<{
        sub: string;
        role: Role;
      }>(body.accessToken);
      expect(decoded.sub).toBe(registered.id);
      expect(decoded.role).toBe(Role.USER);
    });

    it('returns 401 with the same generic error message for incorrect password and nonexistent email', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send(validPayload)
        .expect(201);

      const wrongPasswordRes = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: validPayload.email,
          password: 'WrongPassword123!',
        })
        .expect(401);

      const unknownEmailRes = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: validPayload.password,
        })
        .expect(401);

      const wrongBody = wrongPasswordRes.body as { message?: string };
      const unknownBody = unknownEmailRes.body as { message?: string };
      expect(wrongBody.message).toBeDefined();
      expect(wrongBody.message).toBe(unknownBody.message);
    });

    it('rejects invalid login input with 400 Bad Request', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'not-an-email',
          password: '',
        })
        .expect(400);
    });

    it('rejects login when password exceeds bcrypt 72-byte limit even with valid 72-byte prefix', async () => {
      const seventyTwoBytePassword = 'a'.repeat(72);
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          ...validPayload,
          password: seventyTwoBytePassword,
        })
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: validPayload.email,
          password: `${seventyTwoBytePassword}suffix`,
        })
        .expect(401);
    });
  });
});
