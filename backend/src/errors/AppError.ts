export interface ErrorDetail {
  field: string;
  message: string;
}

const defaultCodes: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  500: 'INTERNAL_ERROR',
};

export class AppError extends Error {
  public readonly code: string;

  /**
   * Bentuk lengkap: `new AppError(404, 'MENU_NOT_FOUND', 'Menu tidak ada.')`.
   * Bentuk singkat: `new AppError(400, 'Pesan error')`, kode diturunkan dari status.
   */
  constructor(
    public readonly statusCode: number,
    codeOrMessage: string,
    message?: string,
    public readonly details?: ErrorDetail[],
  ) {
    super(message ?? codeOrMessage);
    this.code = message === undefined ? (defaultCodes[statusCode] ?? 'ERROR') : codeOrMessage;
    this.name = 'AppError';
  }
}
