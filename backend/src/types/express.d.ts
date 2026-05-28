import type { PublicUserDto } from '../modules/auth/auth.types.js'

declare global {
  namespace Express {
    interface Request {
      user?: PublicUserDto
    }
  }
}

export {}
