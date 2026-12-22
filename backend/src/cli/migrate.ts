import { migrate } from 'drizzle-orm/node-postgres/migrator';

import { runCommand } from './run';

runCommand(async (db) => {
  await migrate(db, { migrationsFolder: './drizzle' });
  console.log('Database đã ở phiên bản mới nhất.');
});
