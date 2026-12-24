import { Router } from 'express';
import { z } from 'zod';
import Redis from 'ioredis';
import * as service from './migration.service';
import { StartMigrationSchema } from './migration.types';
import { AppError } from '../../shared/errors/AppError';
import { config } from '../../config';

export const migrationRouter = Router();

function ok(res: import('express').Response, data: unknown) {
  res.json({ success: true, data, error: null });
}

migrationRouter.post('/', async (req, res, next) => {
  try {
    const dto = StartMigrationSchema.parse(req.body);
    const job = await service.startMigration(dto);
    res.status(201).json({ success: true, data: job, error: null });
  } catch (err) {
    if (err instanceof z.ZodError) next(AppError.badRequest('Validation failed', err.format()));
    else next(err);
  }
});

migrationRouter.get('/', async (_req, res, next) => {
  try {
    ok(res, await service.listMigrations());
  } catch (err) {
    next(err);
  }
});

migrationRouter.get('/:id', async (req, res, next) => {
  try {
    ok(res, await service.getMigration(req.params.id));
  } catch (err) {
    next(err);
  }
});

migrationRouter.get('/:id/errors', async (req, res, next) => {
  try {
    const page = parseInt(String(req.query.page ?? '1'), 10);
    const pageSize = parseInt(String(req.query.pageSize ?? '50'), 10);
    ok(res, await service.getMigrationErrors(req.params.id, page, pageSize));
  } catch (err) {
    next(err);
  }
});

migrationRouter.post('/:id/pause', async (req, res, next) => {
  try {
    await service.pauseMigration(req.params.id);
    ok(res, null);
  } catch (err) {
    next(err);
  }
});

migrationRouter.post('/:id/resume', async (req, res, next) => {
  try {
    await service.resumeMigration(req.params.id);
    ok(res, null);
  } catch (err) {
    next(err);
  }
});

migrationRouter.post('/:id/cancel', async (req, res, next) => {
  try {
    await service.cancelMigration(req.params.id);
    ok(res, null);
  } catch (err) {
    next(err);
  }
});

// SSE progress endpoint
migrationRouter.get('/:id/progress', async (req, res, next) => {
  try {
    const job = await service.getMigration(req.params.id);

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.flushHeaders();

    // Send current progress immediately
    res.write(`data: ${JSON.stringify(job.progress)}\n\n`);

    const subscriber = new Redis(config.REDIS_URL);
    const channel = `migration:${req.params.id}:progress`;

    await subscriber.subscribe(channel);
    subscriber.on('message', (_channel: string, message: string) => {
      res.write(`data: ${message}\n\n`);
    });

    // Send heartbeat every 15s
    const heartbeat = setInterval(() => {
      res.write(': heartbeat\n\n');
    }, 15000);

    req.on('close', () => {
      clearInterval(heartbeat);
      subscriber.unsubscribe(channel).then(() => subscriber.disconnect());
    });
  } catch (err) {
    next(err);
  }
});
