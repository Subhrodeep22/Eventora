import * as path from 'path';
import * as dotenv from 'dotenv';

process.env.NODE_ENV = 'test';

dotenv.config({
  path: path.resolve(__dirname, '../.env.test'),
  override: true,
});

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL must be defined in backend/.env.test for e2e tests.',
  );
}

const parsedUrl = new URL(databaseUrl);
const dbName = parsedUrl.pathname.replace(/^\//, '');
if (!dbName.endsWith('_test')) {
  throw new Error(
    `Refusing to run tests against non-test database "${dbName}". DATABASE_URL must target a *_test database.`,
  );
}
