import { closePool, runMigrations } from '../config/database.js';
import { loadEnv } from '../config/env.js';

async function main() {
  loadEnv();
  await runMigrations();
  console.log('Migrations applied.');
  await closePool();
}

main().catch(async (error) => {
  console.error(
    'Migration failed:',
    error instanceof Error ? error.message : 'unknown_error',
  );
  await closePool();
  process.exit(1);
});
