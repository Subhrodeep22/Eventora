import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Role } from '@prisma/client';
import { JwtPayload } from '../interfaces/authenticated-user.interface';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;

  beforeEach(() => {
    const configService = {
      getOrThrow: jest.fn().mockReturnValue('unit-test-jwt-secret'),
    } as unknown as ConfigService;

    strategy = new JwtStrategy(configService);
  });

  it('returns typed AuthenticatedUser for a valid USER payload', () => {
    const result = strategy.validate({
      sub: 'user-uuid-1',
      role: Role.USER,
    });

    expect(result).toEqual({
      userId: 'user-uuid-1',
      role: Role.USER,
    });
  });

  it('returns typed AuthenticatedUser for a valid ADMIN payload', () => {
    const result = strategy.validate({
      sub: 'admin-uuid-1',
      role: Role.ADMIN,
    });

    expect(result).toEqual({
      userId: 'admin-uuid-1',
      role: Role.ADMIN,
    });
  });

  it('throws UnauthorizedException when payload lacks sub or valid role', () => {
    expect(() => strategy.validate({ sub: '', role: Role.USER })).toThrow(
      UnauthorizedException,
    );

    expect(() =>
      strategy.validate({
        sub: 'user-uuid-1',
        role: 'SUPERADMIN' as Role,
      }),
    ).toThrow(UnauthorizedException);

    expect(() => strategy.validate({} as JwtPayload)).toThrow(
      UnauthorizedException,
    );
  });
});
