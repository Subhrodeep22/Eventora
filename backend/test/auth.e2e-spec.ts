import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Auth Registration (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = moduleFixture.get<PrismaService>(PrismaService);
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

  it('POST /api/auth/register creates a USER with hashed password and excludes passwordHash', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send(validPayload)
      .expect(201);

    expect(response.body).toMatchObject({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: Role.USER,
    });
    expect(response.body).toHaveProperty('id');
    expect(response.body).not.toHaveProperty('passwordHash');
    expect(response.body).not.toHaveProperty('password');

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

  it('POST /api/auth/register rejects duplicate email with 409 Conflict', async () => {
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

  it('POST /api/auth/register rejects invalid registration input with 400 Bad Request', async () => {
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

  it('POST /api/auth/register rejects client-supplied ADMIN role', async () => {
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
