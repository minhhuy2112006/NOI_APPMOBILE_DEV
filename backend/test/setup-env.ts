import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { workerDatabaseUrl } from './test-database';

Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: workerDatabaseUrl(process.env.JEST_WORKER_ID ?? 1),
  LOG_LEVEL: 'fatal',
  JWT_ACCESS_SECRET: 'test-access-secret-with-at-least-32-characters',
  JWT_REFRESH_SECRET: 'test-refresh-secret-with-at-least-32-characters',
  SEPAY_BANKHUB_IPN_API_KEY: 'test-ipn-key',
  UPLOAD_DIR: join(tmpdir(), 'noi-e2e-uploads'),
  ANTHROPIC_API_KEY: '',
  SMTP_URL: '',
});
