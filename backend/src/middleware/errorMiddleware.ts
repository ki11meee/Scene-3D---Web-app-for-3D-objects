import type { NextFunction, Request, Response } from 'express'
import { HttpError } from '../utils/httpError.js'

export function errorMiddleware(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (error instanceof HttpError) {
    res.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
      },
    })
    return
  }

  console.error(error)
  res.status(500).json({
    error: {
      code: 'internal_error',
      message: 'Internal server error',
    },
  })
}
