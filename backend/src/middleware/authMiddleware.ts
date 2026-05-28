import type { NextFunction, Request, Response } from 'express'
import { prisma } from '../prisma.js'
import { HttpError } from '../utils/httpError.js'
import { verifyAuthToken } from '../utils/jwt.js'

export async function authMiddleware(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.header('authorization')
    const token = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : null

    if (!token) {
      throw new HttpError(401, 'unauthorized', 'Unauthorized')
    }

    const payload = verifyAuthToken(token)
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    if (!user) {
      throw new HttpError(401, 'unauthorized', 'Unauthorized')
    }

    req.user = {
      id: user.id,
      email: user.email,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    }
    next()
  } catch (error) {
    next(error instanceof HttpError ? error : new HttpError(401, 'unauthorized', 'Unauthorized'))
  }
}
