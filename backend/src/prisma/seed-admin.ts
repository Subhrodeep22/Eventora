import { PrismaClient, Role } from '@prisma/client';

export interface SeedAdminResult {
  created: boolean;
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
  };
}

// eslint-disable-next-line @typescript-eslint/require-await
export async function seedAdmin(
  prisma: PrismaClient,
  env: NodeJS.ProcessEnv = process.env,
): Promise<SeedAdminResult> {
  void prisma;
  void env;
  throw new Error('seedAdmin is not implemented yet');
}
