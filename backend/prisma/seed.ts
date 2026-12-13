import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { seedAdmin } from '../src/prisma/seed-admin';

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const result = await seedAdmin(prisma);
    console.log(
      result.created
        ? `Seeded admin user: ${result.user.email}`
        : `Admin user already exists: ${result.user.email}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
