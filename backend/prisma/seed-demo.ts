import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import {
  assertDemoSeedDatabase,
  seedDemoEvents,
} from '../src/prisma/seed-demo';

async function main(): Promise<void> {
  assertDemoSeedDatabase(process.env);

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
