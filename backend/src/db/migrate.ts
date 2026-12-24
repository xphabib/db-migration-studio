import { appDb } from './app-db';

async function main() {
  try {
    const [batchNo, log] = await appDb.migrate.latest();
    if (log.length === 0) {
      console.log('Already up to date.');
    } else {
      console.log(`Batch ${batchNo} run: ${log.length} migration(s)`);
      log.forEach((f: string) => console.log(' ✓', f));
    }
  } finally {
    await appDb.destroy();
  }
}

main().catch(err => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
