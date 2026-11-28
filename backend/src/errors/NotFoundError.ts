import { AppError, type ErrorDetail } from './AppError.ts';

export class NotFoundError extends AppError {
  constructor(codeOrMessage: string, message?: string, details?: ErrorDetail[]) {
    super(404, codeOrMessage, message, details);
    this.name = 'NotFoundError';
  }
}
