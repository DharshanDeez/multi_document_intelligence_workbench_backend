import type { NextFunction, Request, Response } from 'express'
import { MulterError } from 'multer'
import { AppError } from './errors.js'

function send(
  res: Response,
  status: number,
  code: string,
  message: string,
  details?: unknown,
): void {
  res.status(status).json({
    error: {
      code,
      message,
      ...(details === undefined ? {} : { details }),
    },
  })
}

export function notFoundHandler(_req: Request, res: Response): void {
  send(res, 404, 'ROUTE_NOT_FOUND', 'That API path does not exist.')
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof AppError) {
    send(res, error.status, error.code, error.message, error.details)
    return
  }

  if (error instanceof SyntaxError) {
    send(res, 400, 'INVALID_JSON', 'The request body is not valid JSON.')
    return
  }

  if (error instanceof MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      send(res, 400, 'FILE_TOO_LARGE', 'One or more files exceed the size limit.')
      return
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      send(res, 400, 'TOO_MANY_FILES', 'Too many files were uploaded in one request.')
      return
    }
    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      send(res, 400, 'UNEXPECTED_FILE_FIELD', 'Upload files in the files field.')
      return
    }
    send(res, 400, 'UPLOAD_FAILED', error.message)
    return
  }

  console.error(error)
  send(res, 500, 'INTERNAL_ERROR', 'Unexpected server error.')
}
