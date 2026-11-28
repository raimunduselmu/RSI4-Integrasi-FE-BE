import type { RequestHandler, Response } from 'express';
import type { ZodError, ZodTypeAny } from 'zod';
import type { ErrorDetail } from '../errors/AppError.ts';
import { ValidationError } from '../errors/ValidationError.ts';

function toDetails(error: ZodError): ErrorDetail[] {
  return error.issues.map((issue) => {
    if (issue.code === 'unrecognized_keys') {
      return {
        field: 'body',
        message: `Field tidak dikenal: ${(issue.keys ?? []).join(', ')}.`,
      };
    }

    return {
      field: issue.path.length > 0 ? String(issue.path[0]) : 'body',
      message: issue.message,
    };
  });
}

/**
 * Satu tempat untuk mengubah ZodError menjadi kontrak error aplikasi.
 * Controller tidak perlu menulis try/catch validasi sendiri.
 */
export function validateBody(schema: ZodTypeAny, message?: string): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      return next(new ValidationError(toDetails(result.error), message));
    }

    req.body = result.data;
    return next();
  };
}

export type ValidationSource = 'body' | 'query' | 'params';

const sourceMessages: Record<ValidationSource, string> = {
  body: 'Data yang dikirim tidak valid.',
  query: 'Parameter query tidak valid.',
  params: 'Parameter URL tidak valid.',
};

/**
 * Validasi generik untuk body/query/params. Hasil parse disimpan di
 * `res.locals.validated[source]` karena `req.query` di Express 5 read-only.
 */
export function validate(
  schema: ZodTypeAny,
  source: ValidationSource,
  message?: string,
): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const details = toDetails(result.error).map((detail) =>
        detail.field === 'body' && source !== 'body' ? { ...detail, field: source } : detail,
      );
      return next(new ValidationError(details, message ?? sourceMessages[source]));
    }

    const locals = res.locals as { validated?: Partial<Record<ValidationSource, unknown>> };
    locals.validated = { ...(locals.validated ?? {}), [source]: result.data };

    if (source === 'body') req.body = result.data;
    return next();
  };
}

export function getValidated<T>(res: Response, source: ValidationSource): T {
  const locals = res.locals as { validated?: Partial<Record<ValidationSource, unknown>> };
  const value = locals.validated?.[source];

  if (value === undefined) {
    throw new Error(`Data ${source} belum divalidasi. Pasang middleware validate().`);
  }

  return value as T;
}
