import { EventCategory, Prisma, PrismaClient } from '@prisma/client';

export interface DemoEventSeed {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  ticketPrice: Prisma.Decimal;
  seatsAvailable: number;
}

export interface SeedDemoResult {
  requested: number;
  created: number;
}

export interface DemoSeedEnvironment {
  NODE_ENV?: string;
  DATABASE_URL?: string;
  ASSESSMENT_DATABASE?: string;
  ALLOW_HOSTED_ASSESSMENT_DEMO_SEED?: string;
}

export function assertDemoSeedDatabase(env: DemoSeedEnvironment): void {
  const databaseUrl = env.DATABASE_URL;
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

  if (env.NODE_ENV?.toLowerCase() === 'production') {
    const hostedAssessment =
      env.ASSESSMENT_DATABASE?.toLowerCase() === 'true' &&
      env.ALLOW_HOSTED_ASSESSMENT_DEMO_SEED?.toLowerCase() === 'true';

    if (!hostedAssessment || !databaseName.includes('assessment')) {
      throw new Error(
        'Production demo seeding requires a dedicated hosted assessment database and both explicit opt-in environment variables.',
      );
    }
  }
}

export const DEMO_EVENT_CODES = [
  'DEMO-EVT-001',
  'DEMO-EVT-002',
  'DEMO-EVT-003',
  'DEMO-EVT-004',
  'DEMO-EVT-005',
  'DEMO-EVT-006',
  'DEMO-EVT-007',
  'DEMO-EVT-008',
  'DEMO-EVT-009',
  'DEMO-EVT-010',
  'DEMO-EVT-011',
  'DEMO-EVT-012',
] as const;

export function buildDemoEvents(now = new Date()): DemoEventSeed[] {
  const at = (days: number, hour: number, minute = 0): Date => {
    const date = new Date(now);
    date.setUTCDate(date.getUTCDate() + days);
    date.setUTCHours(hour - 5, minute - 30, 0, 0);
    return date;
  };

  return [
    {
      eventCode: DEMO_EVENT_CODES[0],
      name: 'Indie After Hours',
      venue: 'antiSOCIAL, Mumbai',
      category: EventCategory.CONCERT,
      startsAt: at(7, 20, 30),
      ticketPrice: new Prisma.Decimal('899.00'),
      seatsAvailable: 96,
    },
    {
      eventCode: DEMO_EVENT_CODES[1],
      name: 'Echoes of the City',
      venue: 'Phoenix Arena, Bengaluru',
      category: EventCategory.CONCERT,
      startsAt: at(12, 19, 0),
      ticketPrice: new Prisma.Decimal('1499.00'),
      seatsAvailable: 64,
    },
    {
      eventCode: DEMO_EVENT_CODES[2],
      name: 'Unplugged Sundays',
      venue: 'Snooze, Chennai',
      category: EventCategory.CONCERT,
      startsAt: at(19, 17, 0),
      ticketPrice: new Prisma.Decimal('0.00'),
      seatsAvailable: 180,
    },
    {
      eventCode: DEMO_EVENT_CODES[3],
      name: 'Matchday Live',
      venue: 'Jawaharlal Nehru Stadium, Delhi',
      category: EventCategory.SPORTS,
      startsAt: at(9, 18, 30),
      ticketPrice: new Prisma.Decimal('1299.00'),
      seatsAvailable: 240,
    },
    {
      eventCode: DEMO_EVENT_CODES[4],
      name: 'The Midnight Run',
      venue: 'Cyber Hub, Gurugram',
      category: EventCategory.SPORTS,
      startsAt: at(23, 23, 45),
      ticketPrice: new Prisma.Decimal('499.00'),
      seatsAvailable: 3,
    },
    {
      eventCode: DEMO_EVENT_CODES[5],
      name: 'Courtside Championship',
      venue: 'Gachibowli Indoor Arena, Hyderabad',
      category: EventCategory.SPORTS,
      startsAt: at(31, 16, 0),
      ticketPrice: new Prisma.Decimal('1999.00'),
      seatsAvailable: 0,
    },
    {
      eventCode: DEMO_EVENT_CODES[6],
      name: 'Future Forward Summit',
      venue: 'BIEC, Bengaluru',
      category: EventCategory.CONFERENCE,
      startsAt: at(38, 9, 30),
      ticketPrice: new Prisma.Decimal('1799.00'),
      seatsAvailable: 320,
    },
    {
      eventCode: DEMO_EVENT_CODES[7],
      name: 'Build Beyond',
      venue: 'Taj Convention Centre, Hyderabad',
      category: EventCategory.CONFERENCE,
      startsAt: at(46, 10, 0),
      ticketPrice: new Prisma.Decimal('999.00'),
      seatsAvailable: 150,
    },
    {
      eventCode: DEMO_EVENT_CODES[8],
      name: 'The Last Act',
      venue: 'Prithvi Theatre, Mumbai',
      category: EventCategory.THEATRE,
      startsAt: at(14, 19, 30),
      ticketPrice: new Prisma.Decimal('799.00'),
      seatsAvailable: 88,
    },
    {
      eventCode: DEMO_EVENT_CODES[9],
      name: 'Stories Under the Spotlight',
      venue: 'Kamal Theatre, Chennai',
      category: EventCategory.THEATRE,
      startsAt: at(27, 18, 0),
      ticketPrice: new Prisma.Decimal('649.00'),
      seatsAvailable: 120,
    },
    {
      eventCode: DEMO_EVENT_CODES[10],
      name: 'The Sunday Social',
      venue: 'Jaipur Polo Grounds, Jaipur',
      category: EventCategory.OTHER,
      startsAt: at(16, 12, 0),
      ticketPrice: new Prisma.Decimal('299.00'),
      seatsAvailable: 210,
    },
    {
      eventCode: DEMO_EVENT_CODES[11],
      name: 'Frames & Flavours',
      venue: 'Kala Ghoda, Mumbai',
      category: EventCategory.OTHER,
      startsAt: at(34, 15, 30),
      ticketPrice: new Prisma.Decimal('1199.00'),
      seatsAvailable: 75,
    },
  ];
}

export async function seedDemoEvents(
  prisma: PrismaClient,
  now = new Date(),
): Promise<SeedDemoResult> {
  const events = buildDemoEvents(now);
  const result = await prisma.event.createMany({
    data: events,
    skipDuplicates: true,
  });

  return {
    requested: events.length,
    created: result.count,
  };
}
