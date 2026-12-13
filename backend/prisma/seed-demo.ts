import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { seedDemoEvents } from '../src/prisma/seed-demo';

function assertDevelopmentDatabase(): void {
  if (process.env.NODE_ENV?.toLowerCase() === 'production') {
    throw new Error('Demo seed refuses to run in production.');
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable is required.');
  }

  const databaseName = new URL(databaseUrl).pathname
    .replace(/^\//, '')
    .toLowerCase();
  if (databaseName.includes('prod') || databaseName.includes('production')) {
    throw new Error(
      `Demo seed refuses to run against production-like database "${databaseName}".`,
    );
  }
}

async function main(): Promise<void> {
  assertDevelopmentDatabase();

  const prisma = new PrismaClient();
  try {
    const result = await seedDemoEvents(prisma);
    console.log(
      `Demo events: ${result.requested} requested, ${result.created} created, ${result.requested - result.created} already present.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
