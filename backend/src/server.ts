import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { runMigrations } from './config/database.js';

async function main() {
  const env = loadEnv();
  await runMigrations();
  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(
      `GainzAlgo email backend listening on port ${env.PORT} (${env.NODE_ENV})`,
    );
  });
}

main().catch((error) => {
  console.error(
    'Failed to start email backend:',
    error instanceof Error ? error.message : 'unknown_error',
  );
  process.exit(1);
});
