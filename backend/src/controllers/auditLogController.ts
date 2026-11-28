import type { Request, Response } from 'express';
import { getValidated } from '../middlewares/validate.ts';
import type { IdParam } from '../schemas/common.ts';
import { parseAuditLogQuery } from '../schemas/auditLogSchema.ts';
import { AuditLogService } from '../services/auditLogService.ts';

export class AuditLogController {
  constructor(
    private readonly auditLogService: AuditLogService = new AuditLogService(),
  ) {}

  getAll = async (req: Request, res: Response): Promise<void> => {
    const query = parseAuditLogQuery(req.query);
    const data = await this.auditLogService.list(query);

    res.status(200).json({
      status: 'success',
      data,
    });
  };

  getById = async (_req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<IdParam>(res, 'params');
    const data = await this.auditLogService.getById(id);

    res.status(200).json({ status: 'success', data });
  };
}
