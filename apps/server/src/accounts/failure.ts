import { Catch, HttpException, Logger, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { AccountError } from '@veil/shared';
import type { ServerResponse } from 'node:http';

const STATUS: Record<AccountError, number> = {
  INVALID_PAYLOAD: 400,
  WRONG_CREDENTIALS: 401,
  SIGN_IN_REQUIRED: 401,
  ITEM_LOCKED: 403,
  NAME_NOT_ALLOWED: 422,
  NOT_FOUND: 404,
  EMAIL_TAKEN: 409,
  RATE_LIMITED: 429,
  ACCOUNTS_DISABLED: 503,
  ACCOUNT_UNAVAILABLE: 503,
};

/** Recusa prevista, que o cliente sabe explicar. */
export class AccountFailure extends HttpException {
  constructor(readonly code: AccountError) {
    super({ error: code }, STATUS[code]);
  }
}

/** Toda resposta de erro da API tem o formato `{ error }`. Falhas imprevistas vão para o log, não para o cliente. */
@Catch()
export class ApiErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('Api');

  catch(error: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<ServerResponse>();
    const code = this.codeOf(error);
    response.statusCode = STATUS[code];
    response.setHeader('content-type', 'application/json');
    response.end(JSON.stringify({ error: code }));
  }

  private codeOf(error: unknown): AccountError {
    if (error instanceof AccountFailure) return error.code;
    // O que o próprio Nest recusa antes do controlador, como um JSON malformado.
    if (error instanceof HttpException && error.getStatus() < 500) return error.getStatus() === 404 ? 'NOT_FOUND' : 'INVALID_PAYLOAD';
    this.logger.error('Falha ao atender uma requisição HTTP', error instanceof Error ? error.stack : String(error));
    return 'ACCOUNT_UNAVAILABLE';
  }
}
