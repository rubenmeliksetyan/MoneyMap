import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { statusToErrorCode } from '../http/status-to-error-code';
import type { FieldError } from '../validation/format-validation-errors';

export type ApiErrorResponse = {
  statusCode: number;
  code: string;
  message: string;
  errors?: FieldError[];
};

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = this.normalizeHttpException(status, exception.getResponse());
      response.status(status).json(body);
      return;
    }

    const err = exception instanceof Error ? exception : new Error(String(exception));
    this.logger.error(err.stack ?? err.message);

    const body: ApiErrorResponse = {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Internal server error',
    };
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(body);
  }

  private normalizeHttpException(
    status: number,
    payload: string | object,
  ): ApiErrorResponse {
    const defaultCode = statusToErrorCode(status);

    if (typeof payload === 'string') {
      return {
        statusCode: status,
        code: defaultCode,
        message: payload,
      };
    }

    const p = payload as Record<string, unknown>;
    const explicitCode =
      typeof p.code === 'string' ? p.code : defaultCode;
    const errors = p.errors;

    if (Array.isArray(errors) && errors.length > 0) {
      return {
        statusCode: status,
        code: explicitCode,
        message:
          typeof p.message === 'string' ? p.message : 'Validation failed',
        errors: errors as FieldError[],
      };
    }

    const nestedMessage = p.message;
    if (Array.isArray(nestedMessage)) {
      return {
        statusCode: status,
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        errors: nestedMessage.map((msg) => ({
          field: 'request',
          messages: [String(msg)],
        })),
      };
    }

    const message =
      typeof nestedMessage === 'string'
        ? nestedMessage
        : typeof p.error === 'string'
          ? p.error
          : 'Request failed';

    return {
      statusCode: status,
      code: explicitCode,
      message,
    };
  }
}
