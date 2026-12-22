export type AppErrorCode =
  | 'auth'
  | 'balance'
  | 'rate'
  | 'request'
  | 'server'
  | 'network'
  | 'timeout'
  | 'empty'
  | 'filtered'
  | 'storage'
  | 'invalid'
  | 'unknown';

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly detail: string;
  readonly status?: number;

  constructor(code: AppErrorCode, detail = '', status?: number) {
    super(detail || code);
    this.name = 'AppError';
    this.code = code;
    this.detail = detail;
    this.status = status;
  }
}

export function mapHttpStatus(status: number): AppErrorCode {
  switch (status) {
    case 401:
      return 'auth';
    case 402:
      return 'balance';
    case 429:
      return 'rate';
    case 400:
    case 422:
      return 'request';
    case 500:
    case 503:
    case 504:
      return 'server';
    default:
      return 'server';
  }
}
