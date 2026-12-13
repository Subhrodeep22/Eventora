import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

export interface SeedAdminResult {
  created: boolean;
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
  };
}

export async function seedAdmin(
  prisma: PrismaClient,
  env: NodeJS.ProcessEnv = process.env,
): Promise<SeedAdminResult> {
  const rawEmail = env.ADMIN_EMAIL?.trim();
  const rawPassword = env.ADMIN_PASSWORD;
  const adminName = env.ADMIN_NAME?.trim() || 'Eventora Admin';

  if (!rawEmail) {
    throw new Error('ADMIN_EMAIL environment variable is required');
  }

  if (!rawPassword || rawPassword.length < 8) {
    throw new Error(
      'ADMIN_PASSWORD environment variable is required and must be at least 8 characters',
    );
  }

  if (Buffer.byteLength(rawPassword, 'utf8') > 72) {
    throw new Error('ADMIN_PASSWORD must not exceed 72 bytes');
  }

  const email = rawEmail.toLowerCase();

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });

  if (existingUser) {
    if (existingUser.role !== Role.ADMIN) {
      throw new Error(
        `Refusing to overwrite existing non-admin user (${email})`,
      );
    }

    return {
      created: false,
      user: {
        id: existingUser.id,
        name: existingUser.name,
        email: existingUser.email,
        role: existingUser.role,
      },
    };
  }

  const passwordHash = await bcrypt.hash(rawPassword, 12);

  const createdUser = await prisma.user.create({
    data: {
      name: adminName,
      email,
      passwordHash,
      role: Role.ADMIN,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });

  return {
    created: true,
    user: {
      id: createdUser.id,
      name: createdUser.name,
      email: createdUser.email,
      role: createdUser.role,
    },
  };
}
