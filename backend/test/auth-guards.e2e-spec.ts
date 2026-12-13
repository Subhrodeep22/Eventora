import { Controller, Get, INestApplication, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { Role } from '@prisma/client';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { CurrentUser } from '../src/auth/decorators/current-user.decorator';
import { Roles } from '../src/auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../src/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../src/auth/guards/roles.guard';
import type { AuthenticatedUser } from '../src/auth/interfaces/authenticated-user.interface';

@Controller('test-protected')
class TestProtectedController {
  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return { user };
  }

  @Get('authenticated')
  @UseGuards(JwtAuthGuard, RolesGuard)
  getAnyAuthenticated(@CurrentUser() user: AuthenticatedUser) {
    return { accessed: true, user };
  }

  @Get('admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  getAdminOnly(@CurrentUser() user: AuthenticatedUser) {
    return { admin: true, user };
  }
}

describe('JWT Auth & Roles Guards (e2e)', () => {
  let app: INestApplication<App>;
  let jwtService: JwtService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestProtectedController],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();

    jwtService = moduleFixture.get<JwtService>(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns 401 when JWT is missing', async () => {
    await request(app.getHttpServer())
      .get('/api/test-protected/me')
      .expect(401);

    await request(app.getHttpServer())
      .get('/api/test-protected/admin')
      .expect(401);
  });

  it('returns 401 when JWT is invalid or tampered', async () => {
    await request(app.getHttpServer())
      .get('/api/test-protected/me')
      .set('Authorization', 'Bearer invalid.jwt.token')
      .expect(401);
  });

  it('returns 401 when JWT is expired', async () => {
    const expiredToken = await jwtService.signAsync(
      { sub: 'user-1', role: Role.USER },
      { expiresIn: '-10s' },
    );

    await request(app.getHttpServer())
      .get('/api/test-protected/me')
      .set('Authorization', `Bearer ${expiredToken}`)
      .expect(401);
  });

  it('authenticates valid JWT and populates CurrentUser', async () => {
    const token = await jwtService.signAsync({
      sub: 'user-123',
      role: Role.USER,
    });

    const response = await request(app.getHttpServer())
      .get('/api/test-protected/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toEqual({
      user: {
        userId: 'user-123',
        role: Role.USER,
      },
    });
  });

  it('allows authenticated USER and ADMIN on endpoints without a specific role', async () => {
    const userToken = await jwtService.signAsync({
      sub: 'user-123',
      role: Role.USER,
    });
    const adminToken = await jwtService.signAsync({
      sub: 'admin-456',
      role: Role.ADMIN,
    });

    const userRes = await request(app.getHttpServer())
      .get('/api/test-protected/authenticated')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(userRes.body).toEqual({
      accessed: true,
      user: { userId: 'user-123', role: Role.USER },
    });

    const adminRes = await request(app.getHttpServer())
      .get('/api/test-protected/authenticated')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(adminRes.body).toEqual({
      accessed: true,
      user: { userId: 'admin-456', role: Role.ADMIN },
    });
  });

  it('returns 403 when regular USER accesses admin-only endpoint', async () => {
    const userToken = await jwtService.signAsync({
      sub: 'user-123',
      role: Role.USER,
    });

    await request(app.getHttpServer())
      .get('/api/test-protected/admin')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);
  });

  it('allows ADMIN user to access admin-only endpoint', async () => {
    const adminToken = await jwtService.signAsync({
      sub: 'admin-456',
      role: Role.ADMIN,
    });

    const response = await request(app.getHttpServer())
      .get('/api/test-protected/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(response.body).toEqual({
      admin: true,
      user: { userId: 'admin-456', role: Role.ADMIN },
    });
  });
});
