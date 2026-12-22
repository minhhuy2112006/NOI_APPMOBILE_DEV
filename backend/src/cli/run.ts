import 'dotenv/config';

import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

/** Chạy một lệnh vận hành với kết nối database riêng. */
export function runCommand(
  command: (db: NodePgDatabase) => Promise<void>,
): void {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    console.error('Thiếu DATABASE_URL.');
    process.exitCode = 1;
    return;
  }

  const pool = new Pool({ connectionString, max: 1 });

  command(drizzle({ client: pool }))
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    })
    .finally(() => void pool.end());
}
