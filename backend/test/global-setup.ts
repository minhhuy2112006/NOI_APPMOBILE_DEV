import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client } from 'pg';

import {
  baseTestDatabaseUrl,
  workerDatabaseUrl,
  WORKERS,
} from './test-database';

export default async function globalSetup(): Promise<void> {
  const base = baseTestDatabaseUrl();
  const client = new Client({ connectionString: base });
  await client.connect();
  await migrate(drizzle({ client }), { migrationsFolder: './drizzle' });
  await client.end();

  // Không thể sao một database đang có kết nối, nên đi qua "postgres".
  const adminUrl = new URL(base);
  adminUrl.pathname = '/postgres';
  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  const template = new URL(base).pathname.slice(1);
  for (let worker = 1; worker <= WORKERS; worker += 1) {
    const name = new URL(workerDatabaseUrl(worker)).pathname.slice(1);
    await admin.query(`drop database if exists "${name}" with (force)`);
    await admin.query(`create database "${name}" template "${template}"`);
  }
  await admin.end();
}
