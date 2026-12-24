import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import { config } from './config';
import { appDb } from './db/app-db';
import { connectionRouter } from './modules/connection/connection.controller';
import { schemaRouter } from './modules/schema/schema.controller';
import { mappingRouter } from './modules/mapping/mapping.controller';
import { migrationRouter } from './modules/migration/migration.controller';
import { errorMiddleware } from './shared/errors/error.middleware';
import { logger } from './shared/utils/logger';

export { logger };

const app = express();

app.use(helmet());
app.use(cors());
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(morgan('combined', { stream: { write: msg => logger.http(msg.trim()) } }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/connections', connectionRouter);
app.use('/api/schema', schemaRouter);
app.use('/api/mappings', mappingRouter);
app.use('/api/migrations', migrationRouter);

app.use(errorMiddleware);

async function bootstrap() {
  try {
    // Run migrations
    await appDb.migrate.latest();
    logger.info('Database migrations applied');

    // Initialize Bull worker (importing registers the processor)
    await import('./modules/migration/migration.worker');
    logger.info('Migration worker initialized');

    app.listen(config.PORT, () => {
      logger.info(`Server listening on port ${config.PORT}`);
    });
  } catch (err) {
    logger.error('Bootstrap failed', { error: err });
    process.exit(1);
  }
}

bootstrap();

export default app;
