import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { ROLES_KEY, Roles } from '../decorators/roles.decorator';
import { AuthenticatedUser } from '../interfaces/authenticated-user.interface';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  let reflector: Reflector;
  let guard: RolesGuard;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new RolesGuard(reflector);
  });

  function createMockContext(
    handler: () => void,
    controllerClass: new (...args: never[]) => unknown,
    user?: AuthenticatedUser,
  ): ExecutionContext {
    return {
      getHandler: () => handler,
      getClass: () => controllerClass,
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    } as unknown as ExecutionContext;
  }

  class TestController {
    publicRoute(this: void): void {}

    @Roles(Role.ADMIN)
    adminRoute(this: void): void {}
  }

  it('attaches roles metadata with Roles decorator', () => {
    const metadata = reflector.get<Role[]>(
      ROLES_KEY,
      TestController.prototype.adminRoute,
    );
    expect(metadata).toEqual([Role.ADMIN]);
  });

  it('allows authenticated users when no specific role is required', () => {
    const ctx = createMockContext(
      TestController.prototype.publicRoute,
      TestController,
      { userId: 'user-1', role: Role.USER },
    );

    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('denies regular USER on ADMIN-only endpoint', () => {
    const ctx = createMockContext(
      TestController.prototype.adminRoute,
      TestController,
      { userId: 'user-1', role: Role.USER },
    );

    expect(guard.canActivate(ctx)).toBe(false);
  });

  it('allows ADMIN user on ADMIN-only endpoint', () => {
    const ctx = createMockContext(
      TestController.prototype.adminRoute,
      TestController,
      { userId: 'admin-1', role: Role.ADMIN },
    );

    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('denies access when user is missing on role-protected endpoint', () => {
    const ctx = createMockContext(
      TestController.prototype.adminRoute,
      TestController,
      undefined,
    );

    expect(guard.canActivate(ctx)).toBe(false);
  });
});
