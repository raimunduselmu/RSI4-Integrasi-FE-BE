import { Router } from 'express';
import { StallController } from '../controllers/stallController.ts';
import { authenticate } from '../middlewares/auth.ts';
import { authorize } from '../middlewares/authorize.ts';
import { validate } from '../middlewares/validate.ts';
import { idParamSchema } from '../schemas/common.ts';
import { createStallSchema, stallQuerySchema, updateStallSchema } from '../schemas/stallSchema.ts';

const stallRouter = Router();
const stallController = new StallController();

// Katalog warung tetap publik.
stallRouter.get('/', validate(stallQuerySchema, 'query'), stallController.getStalls);

// Dashboard Owner hanya boleh melihat warung miliknya sendiri.
stallRouter.get('/mine', authenticate, authorize('owner'), stallController.getMyStalls);

stallRouter.get('/:id', validate(idParamSchema, 'params'), stallController.getStall);

stallRouter.post(
  '/',
  authenticate,
  authorize('admin', 'owner'),
  validate(createStallSchema, 'body', 'Data warung tidak valid.'),
  stallController.createStall,
);
stallRouter.put(
  '/:id',
  authenticate,
  authorize('admin', 'owner'),
  validate(idParamSchema, 'params'),
  validate(updateStallSchema, 'body', 'Data warung tidak valid.'),
  stallController.updateStall,
);
stallRouter.delete(
  '/:id',
  authenticate,
  authorize('admin', 'owner'),
  validate(idParamSchema, 'params'),
  stallController.deleteStall,
);

export { stallRouter };
