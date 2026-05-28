import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'

export interface JwtPayload {
  sub: string
  email: string
}

export function signAuthToken(payload: JwtPayload) {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  })
}

export function verifyAuthToken(token: string) {
  return jwt.verify(token, env.jwtSecret) as JwtPayload
}
