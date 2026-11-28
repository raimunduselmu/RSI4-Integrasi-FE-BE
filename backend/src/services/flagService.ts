import type { FlagDto } from '../dtos/flagDto.ts';
import { AppError } from '../errors/AppError.ts';
import { NotFoundError } from '../errors/NotFoundError.ts';
import { FlagRepository, type FlagRow } from '../repositories/flagRepository.ts';
import { ReviewRepository } from '../repositories/reviewRepository.ts';
import type { CreateFlagInput, FlagQuery, UpdateFlagInput } from '../schemas/flagSchema.ts';
import type { AuthUser } from '../types/user.ts';
import { withTransaction } from '../db/transaction.ts';
import { AuditLogService } from './auditLogService.ts';

export class FlagService {
  private flagRepository: FlagRepository;
  private reviewRepository: ReviewRepository;
  private auditLogService: AuditLogService;

  constructor(
    flagRepository: FlagRepository = new FlagRepository(),
    reviewRepository: ReviewRepository = new ReviewRepository(),
    auditLogService: AuditLogService = new AuditLogService(),
  ) {
    this.flagRepository = flagRepository;
    this.reviewRepository = reviewRepository;
    this.auditLogService = auditLogService;
  }

  private toDto(row: FlagRow): FlagDto {
    return {
      id: row.id,
      reviewId: row.reviewId,
      reportedBy: row.reportedBy,
      reporterName: row.reporterName,
      reviewComment: row.reviewComment,
      stallId: row.stallId,
      stallName: row.stallName,
      reason: row.reason,
      status: row.status,
      createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : null,
    };
  }

  async create(reviewId: number, input: CreateFlagInput, user: AuthUser): Promise<FlagDto> {
    const review = await this.reviewRepository.findById(reviewId);
    if (!review) throw new NotFoundError('Review tidak ditemukan');

    const row = await withTransaction(async (transaction) => {
      const created = await this.flagRepository.create(
        reviewId,
        user.id,
        input.reason ?? null,
        transaction,
      );
      if (!created) throw new AppError(500, 'Flag gagal dibuat');

      await this.auditLogService.record(
        {
          userId: user.id,
          action: 'CREATE_FLAG',
          targetTable: 'FLAGS',
          targetId: created.id,
          metadata: { reviewId, reason: input.reason ?? null },
        },
        transaction,
      );

      return created;
    });

    return this.toDto(row);
  }

  async list(params: FlagQuery): Promise<FlagDto[]> {
    const rows = await this.flagRepository.findAll(params.status);
    return rows.map((row) => this.toDto(row));
  }

  async updateStatus(id: number, input: UpdateFlagInput, user: AuthUser): Promise<FlagDto> {
    const current = await this.flagRepository.findById(id);
    if (!current) throw new NotFoundError('Flag tidak ditemukan');

    const row = await withTransaction(async (transaction) => {
      const updated = await this.flagRepository.updateStatus(id, input.status, transaction);
      if (!updated) throw new NotFoundError('Flag tidak ditemukan');

      await this.auditLogService.record(
        {
          userId: user.id,
          action: 'UPDATE_FLAG',
          targetTable: 'FLAGS',
          targetId: updated.id,
          metadata: { before: current.status, after: input.status },
        },
        transaction,
      );

      return updated;
    });

    return this.toDto(row);
  }
}
