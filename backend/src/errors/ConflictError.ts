import { AppError, type ErrorDetail } from './AppError.ts';

export class ConflictError extends AppError {
  constructor(codeOrMessage: string, message?: string, details?: ErrorDetail[]) {
    super(409, codeOrMessage, message, details);
    this.name = 'ConflictError';
  }
}
