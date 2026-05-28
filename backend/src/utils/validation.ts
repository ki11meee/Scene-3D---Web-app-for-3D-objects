import { HttpError } from './httpError.js'

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function assertValidEmail(email: unknown): asserts email is string {
  if (typeof email !== 'string' || !emailRegex.test(email.trim())) {
    throw new HttpError(400, 'invalid_email', 'Invalid email')
  }
}

export function assertValidPassword(password: unknown): asserts password is string {
  if (typeof password !== 'string' || password.length < 6) {
    throw new HttpError(400, 'invalid_password', 'Password must contain at least 6 characters')
  }
}

export function assertNonEmptyString(value: unknown, code: string, message: string): asserts value is string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new HttpError(400, code, message)
  }
}
