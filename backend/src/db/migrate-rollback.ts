import { appDb } from './app-db';

async function main() {
  try {
    const [batchNo, log] = await appDb.migrate.rollback();
    if (log.length === 0) {
      console.log('Nothing to rollback.');
    } else {
      console.log(`Rolled back batch ${batchNo}: ${log.length} migration(s)`);
      log.forEach((f: string) => console.log(' ✓', f));
    }
  } finally {
    await appDb.destroy();
  }
}

main().catch(err => {
  console.error('Rollback failed:', err.message);
  process.exit(1);
});
