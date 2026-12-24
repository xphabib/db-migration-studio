import { Router } from 'express';
import { z } from 'zod';
import * as service from './connection.service';
import { CreateConnectionSchema } from './connection.types';
import { AppError } from '../../shared/errors/AppError';

export const connectionRouter = Router();

function ok(res: import('express').Response, data: unknown) {
  res.json({ success: true, data, error: null });
}

connectionRouter.post('/', async (req, res, next) => {
  try {
    const dto = CreateConnectionSchema.parse(req.body);
    const connection = await service.createConnection(dto);
    res.status(201).json({ success: true, data: connection, error: null });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(AppError.badRequest('Validation failed', err.format()));
    } else {
      next(err);
    }
  }
});

connectionRouter.get('/', async (_req, res, next) => {
  try {
    ok(res, await service.listConnections());
  } catch (err) {
    next(err);
  }
});

connectionRouter.get('/:id', async (req, res, next) => {
  try {
    ok(res, await service.getConnection(req.params.id));
  } catch (err) {
    next(err);
  }
});

connectionRouter.delete('/:id', async (req, res, next) => {
  try {
    await service.deleteConnection(req.params.id);
    ok(res, null);
  } catch (err) {
    next(err);
  }
});

connectionRouter.post('/:id/test', async (req, res, next) => {
  try {
    const result = await service.testConnectionById(req.params.id);
    ok(res, result);
  } catch (err) {
    next(err);
  }
});
