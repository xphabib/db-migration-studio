import { Router } from 'express';
import { z } from 'zod';
import * as service from './mapping.service';
import { CreateMappingSchema, UpdateMappingSchema } from './mapping.types';
import { AppError } from '../../shared/errors/AppError';

export const mappingRouter = Router();

function ok(res: import('express').Response, data: unknown) {
  res.json({ success: true, data, error: null });
}

mappingRouter.post('/', async (req, res, next) => {
  try {
    const dto = CreateMappingSchema.parse(req.body);
    const mapping = await service.createMapping(dto);
    res.status(201).json({ success: true, data: mapping, error: null });
  } catch (err) {
    if (err instanceof z.ZodError) next(AppError.badRequest('Validation failed', err.format()));
    else next(err);
  }
});

mappingRouter.get('/', async (_req, res, next) => {
  try {
    ok(res, await service.listMappings());
  } catch (err) {
    next(err);
  }
});

mappingRouter.get('/:id', async (req, res, next) => {
  try {
    ok(res, await service.getMapping(req.params.id));
  } catch (err) {
    next(err);
  }
});

mappingRouter.put('/:id', async (req, res, next) => {
  try {
    const dto = UpdateMappingSchema.parse(req.body);
    ok(res, await service.updateMapping(req.params.id, dto));
  } catch (err) {
    if (err instanceof z.ZodError) next(AppError.badRequest('Validation failed', err.format()));
    else next(err);
  }
});

mappingRouter.delete('/:id', async (req, res, next) => {
  try {
    await service.deleteMapping(req.params.id);
    ok(res, null);
  } catch (err) {
    next(err);
  }
});

mappingRouter.post('/:id/validate', async (req, res, next) => {
  try {
    ok(res, await service.validateMapping(req.params.id));
  } catch (err) {
    next(err);
  }
});
