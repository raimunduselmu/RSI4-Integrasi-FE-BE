import { z } from 'zod';
import { ValidationError } from '../errors/ValidationError.ts';

const dateOnly = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Gunakan format tanggal YYYY-MM-DD.')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00`);

    if (Number.isNaN(date.getTime())) return false;

    const [year, month, day] = value.split('-').map(Number);

    return (
      date.getFullYear() === year &&
      date.getMonth() + 1 === month &&
      date.getDate() === day
    );
  }, 'Tanggal tidak valid.');

/** Query string berupa teks: hanya digit tanpa tanda/desimal/eksponen yang diterima. */
function positiveInt(field: string) {
  return z
    .string({ invalid_type_error: `${field} harus dikirim satu kali.` })
    .trim()
    .regex(/^[1-9]\d*$/, `${field} harus bilangan bulat positif.`)
    .transform(Number)
    .refine((value) => Number.isSafeInteger(value) && value <= 2_147_483_647, {
      message: `${field} terlalu besar.`,
    });
}

export const auditLogQuerySchema = z
  .object({
    page: z.coerce
      .number({ invalid_type_error: 'page harus berupa angka.' })
      .int('page harus bilangan bulat.')
      .min(1, 'page minimal 1.')
      .default(1),
    pageSize: z.coerce
      .number({ invalid_type_error: 'pageSize harus berupa angka.' })
      .int('pageSize harus bilangan bulat.')
      .min(1, 'pageSize minimal 1.')
      .max(100, 'pageSize maksimal 100.')
      .default(20),
    action: z.string().trim().max(50, 'action maksimal 50 karakter.').optional(),
    targetTable: z.string().trim().max(50, 'targetTable maksimal 50 karakter.').optional(),
    targetId: positiveInt('targetId').optional(),
    userId: positiveInt('userId').optional(),
    from: dateOnly.optional(),
    to: dateOnly.optional(),
  })
  .strict()
  .refine(
    (value) => !value.from || !value.to || value.from <= value.to,
    {
      message: 'Tanggal awal tidak boleh melewati tanggal akhir.',
      path: ['from'],
    },
  );

export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;

/** Dipakai controller karena `req.query` di Express 5 bersifat read-only. */
export function parseAuditLogQuery(raw: unknown): AuditLogQuery {
  const result = auditLogQuerySchema.safeParse(raw);

  if (!result.success) {
    const details = result.error.issues.map((issue) => {
      if (issue.code === 'unrecognized_keys') {
        return {
          field: 'query',
          message: `Parameter tidak dikenal: ${issue.keys.join(', ')}.`,
        };
      }

      return {
        field: issue.path.length > 0 ? String(issue.path[0]) : 'query',
        message: issue.message,
      };
    });

    throw new ValidationError(details, 'Parameter filter audit tidak valid.');
  }

  return result.data;
}
