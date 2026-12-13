import { EventCategory, Prisma, PrismaClient } from '@prisma/client';
import {
  assertDemoSeedDatabase,
  buildDemoEvents,
  DEMO_EVENT_CODES,
  seedDemoEvents,
} from './seed-demo';

describe('seedDemoEvents', () => {
  const now = new Date('2026-12-13T10:00:00.000Z');

  it('allows hosted assessment seeding only with both explicit opt-ins', () => {
    expect(() =>
      assertDemoSeedDatabase({
        NODE_ENV: 'production',
        DATABASE_URL:
          'postgresql://user:pass@host/neon_assessment?sslmode=require',
        ASSESSMENT_DATABASE: 'true',
        ALLOW_HOSTED_ASSESSMENT_DEMO_SEED: 'true',
      }),
    ).not.toThrow();

    expect(() =>
      assertDemoSeedDatabase({
        NODE_ENV: 'production',
        DATABASE_URL:
          'postgresql://user:pass@host/neon_assessment?sslmode=require',
        ASSESSMENT_DATABASE: 'false',
        ALLOW_HOSTED_ASSESSMENT_DEMO_SEED: 'true',
      }),
    ).toThrow(/dedicated hosted assessment database/i);

    expect(() =>
      assertDemoSeedDatabase({
        NODE_ENV: 'production',
        DATABASE_URL:
          'postgresql://user:pass@host/neon_production?sslmode=require',
        ASSESSMENT_DATABASE: 'true',
        ALLOW_HOSTED_ASSESSMENT_DEMO_SEED: 'true',
      }),
    ).toThrow(/production-like database/i);
  });

  it('builds 12 deterministic future demo events across all categories', () => {
    const events = buildDemoEvents(now);

    expect(events).toHaveLength(12);
    expect(events.map((event) => event.eventCode)).toEqual(DEMO_EVENT_CODES);
    expect(new Set(events.map((event) => event.category))).toEqual(
      new Set([
        EventCategory.CONCERT,
        EventCategory.SPORTS,
        EventCategory.CONFERENCE,
        EventCategory.THEATRE,
        EventCategory.OTHER,
      ]),
    );
    expect(events.every((event) => event.startsAt > now)).toBe(true);
  });

  it('stores demo times as UTC from Indian Standard Time', () => {
    const events = buildDemoEvents(now);
    const indie = events.find((event) => event.eventCode === 'DEMO-EVT-001');

    expect(indie?.startsAt.toISOString()).toBe('2026-12-20T15:00:00.000Z');
  });

  it('includes free, sold-out and low-availability events', () => {
    const events = buildDemoEvents(now);

    expect(
      events.some((event) => event.ticketPrice.equals(new Prisma.Decimal('0'))),
    ).toBe(true);
    expect(events.some((event) => event.seatsAvailable === 0)).toBe(true);
    expect(events.some((event) => event.seatsAvailable === 3)).toBe(true);
  });

  it('uses createMany with skipDuplicates and never supplies updates', async () => {
    const createMany = jest
      .fn<Promise<{ count: number }>, [unknown]>()
      .mockResolvedValue({ count: 12 });
    const prisma = {
      event: { createMany },
    } as unknown as PrismaClient;

    const result = await seedDemoEvents(prisma, now);

    expect(result).toEqual({ requested: 12, created: 12 });
    expect(createMany).toHaveBeenCalledTimes(1);
    const callArguments: unknown = createMany.mock.calls[0]?.[0];
    expect(callArguments).toEqual(
      expect.objectContaining({ skipDuplicates: true }),
    );
  });

  it('reports already-present events without changing existing rows', async () => {
    const createMany = jest.fn().mockResolvedValue({ count: 0 });
    const prisma = {
      event: { createMany },
    } as unknown as PrismaClient;

    await expect(seedDemoEvents(prisma, now)).resolves.toEqual({
      requested: 12,
      created: 0,
    });
  });
});
