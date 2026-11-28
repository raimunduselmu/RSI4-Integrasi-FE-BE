import { Router } from 'express';
import { AuditLogController } from '../controllers/auditLogController.ts';
import { authenticate } from '../middlewares/auth.ts';
import { authorize } from '../middlewares/authorize.ts';
import { validate } from '../middlewares/validate.ts';
import { idParamSchema } from '../schemas/common.ts';

const auditLogRouter = Router();
const auditLogController = new AuditLogController();

// Riwayat audit hanya untuk admin. Tidak ada endpoint ubah/hapus: audit
// bersifat append-only supaya jejaknya tidak bisa dimanipulasi dari aplikasi.
auditLogRouter.use(authenticate, authorize('admin'));

auditLogRouter.get('/', auditLogController.getAll);
auditLogRouter.get(
  '/:id',
  validate(idParamSchema, 'params', 'Id audit tidak valid.'),
  auditLogController.getById,
);

export { auditLogRouter };
