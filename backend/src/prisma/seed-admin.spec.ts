import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { seedAdmin } from './seed-admin';

describe('seedAdmin', () => {
  let prismaMock: {
    user: {
      findUnique: jest.Mock;
      create: jest.Mock<
        Promise<unknown>,
        [
          {
            data: {
              name: string;
              email: string;
              passwordHash: string;
              role: Role;
            };
          },
        ]
      >;
    };
  };

  beforeEach(() => {
    prismaMock = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn<
          Promise<unknown>,
          [
            {
              data: {
                name: string;
                email: string;
                passwordHash: string;
                role: Role;
              };
            },
          ]
        >(),
      },
    };
  });

  it('creates an ADMIN user with hashed password from environment variables', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.create.mockImplementation(({ data }) =>
      Promise.resolve({
        id: 'admin-uuid-1',
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        role: data.role,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    );

    const result = await seedAdmin(prismaMock as unknown as PrismaClient, {
      ADMIN_NAME: 'Platform Admin',
      ADMIN_EMAIL: 'Admin@Eventora.dev',
      ADMIN_PASSWORD: 'StrongAdminPassword123!',
    });

    expect(result.created).toBe(true);
    expect(result.user).toEqual({
      id: 'admin-uuid-1',
      name: 'Platform Admin',
      email: 'admin@eventora.dev',
      role: Role.ADMIN,
    });
    expect(result.user).not.toHaveProperty('passwordHash');

    const createCall = prismaMock.user.create.mock.calls[0][0];
    expect(createCall.data.role).toBe(Role.ADMIN);
    expect(createCall.data.email).toBe('admin@eventora.dev');
    expect(createCall.data.passwordHash).not.toBe('StrongAdminPassword123!');
    expect(
      await bcrypt.compare(
        'StrongAdminPassword123!',
        createCall.data.passwordHash,
      ),
    ).toBe(true);
  });

  it('is idempotent and skips creation when ADMIN user already exists', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'admin-uuid-1',
      name: 'Platform Admin',
      email: 'admin@eventora.dev',
      role: Role.ADMIN,
    });

    const result = await seedAdmin(prismaMock as unknown as PrismaClient, {
      ADMIN_EMAIL: 'admin@eventora.dev',
      ADMIN_PASSWORD: 'StrongAdminPassword123!',
    });

    expect(result.created).toBe(false);
    expect(result.user).toEqual({
      id: 'admin-uuid-1',
      name: 'Platform Admin',
      email: 'admin@eventora.dev',
      role: Role.ADMIN,
    });
    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });

  it('throws when ADMIN_EMAIL or ADMIN_PASSWORD is missing', async () => {
    await expect(
      seedAdmin(prismaMock as unknown as PrismaClient, {
        ADMIN_EMAIL: '',
        ADMIN_PASSWORD: 'StrongAdminPassword123!',
      }),
    ).rejects.toThrow(/ADMIN_EMAIL/i);

    await expect(
      seedAdmin(prismaMock as unknown as PrismaClient, {
        ADMIN_EMAIL: 'admin@eventora.dev',
        ADMIN_PASSWORD: '',
      }),
    ).rejects.toThrow(/ADMIN_PASSWORD/i);
  });

  it('rejects ADMIN_PASSWORD exceeding 72 UTF-8 bytes', async () => {
    await expect(
      seedAdmin(prismaMock as unknown as PrismaClient, {
        ADMIN_EMAIL: 'admin@eventora.dev',
        ADMIN_PASSWORD: 'a'.repeat(73),
      }),
    ).rejects.toThrow(/72 bytes/i);
  });

  it('refuses to overwrite or elevate an existing non-ADMIN account', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-uuid-1',
      name: 'Regular User',
      email: 'admin@eventora.dev',
      role: Role.USER,
    });

    await expect(
      seedAdmin(prismaMock as unknown as PrismaClient, {
        ADMIN_EMAIL: 'admin@eventora.dev',
        ADMIN_PASSWORD: 'StrongAdminPassword123!',
      }),
    ).rejects.toThrow(/non-admin/i);
    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });
});
