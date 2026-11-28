import type sql from 'mssql';
import type { AuditLogDto, AuditLogPageDto } from '../dtos/auditLogDto.ts';
import { NotFoundError } from '../errors/NotFoundError.ts';
import {
  AuditLogRepository,
  type AuditEntry,
} from '../repositories/auditLogRepository.ts';
import type { AuditLogQuery } from '../schemas/auditLogSchema.ts';
import type { AuthUser } from '../types/user.ts';
import type { RequestContext } from '../utils/requestContext.ts';

export type AuthAuditResult = 'success' | 'failed';

export class AuditLogService {
  constructor(
    private readonly auditLogRepository: AuditLogRepository = new AuditLogRepository(),
  ) {}

  /** Dipanggil di dalam transaksi mutasi bisnis supaya audit ikut atomik. */
  async record(
    entry: AuditEntry,
    transaction?: sql.Transaction,
  ): Promise<void> {
    await this.auditLogRepository.insert(entry, transaction);
  }

  /**
   * Audit autentikasi bersifat best-effort: error ditangkap dan hanya dicatat
   * di console, sehingga kegagalan audit tidak pernah menggagalkan login/logout.
   * Metadata hanya berisi role, ip_address, user_agent, dan result.
   */
  private async recordAuth(
    action: 'LOGIN' | 'LOGOUT',
    user: Pick<AuthUser, 'id' | 'role'>,
    context: RequestContext,
    result: AuthAuditResult,
  ): Promise<boolean> {
    try {
      await this.record({
        userId: user.id,
        action,
        targetTable: 'USERS',
        targetId: user.id,
        metadata: {
          role: user.role,
          ip_address: context.ipAddress,
          user_agent: context.userAgent,
          result,
        },
      });
      return true;
    } catch (error) {
      console.error(`Audit ${action} gagal dicatat:`, error);
      return false;
    }
  }

  recordLogin(
    user: Pick<AuthUser, 'id' | 'role'>,
    context: RequestContext,
    result: AuthAuditResult = 'success',
  ): Promise<boolean> {
    return this.recordAuth('LOGIN', user, context, result);
  }

  recordLogout(
    user: Pick<AuthUser, 'id' | 'role'>,
    context: RequestContext,
  ): Promise<boolean> {
    return this.recordAuth('LOGOUT', user, context, 'success');
  }

  async list(query: AuditLogQuery): Promise<AuditLogPageDto> {
    const { items, total } = await this.auditLogRepository.findPage(query);
    const totalPages = total === 0 ? 0 : Math.ceil(total / query.pageSize);

    return {
      items,
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages,
      },
    };
  }

  async getById(id: number): Promise<AuditLogDto> {
    const item = await this.auditLogRepository.findById(id);

    if (!item) {
      throw new NotFoundError(
        'AUDIT_LOG_NOT_FOUND',
        `Catatan audit dengan id ${id} tidak ditemukan.`,
      );
    }

    return item;
  }
}
