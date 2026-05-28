import dotenv from 'dotenv'
import type { SignOptions } from 'jsonwebtoken'

dotenv.config()

function readEnv(name: string, fallback?: string) {
  const value = process.env[name] ?? fallback
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value
}

export const env = {
  databaseUrl: readEnv('DATABASE_URL'),
  jwtSecret: readEnv('JWT_SECRET'),
  jwtExpiresIn: readEnv('JWT_EXPIRES_IN', '7d') as SignOptions['expiresIn'],
  port: Number(process.env.PORT ?? 4000),
  corsOrigin: readEnv('CORS_ORIGIN', 'http://localhost:3000'),
}
