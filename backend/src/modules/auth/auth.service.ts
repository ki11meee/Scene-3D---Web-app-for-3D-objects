import { Prisma } from '@prisma/client'
import { prisma } from '../../prisma.js'
import { HttpError } from '../../utils/httpError.js'
import { signAuthToken } from '../../utils/jwt.js'
import { comparePassword, hashPassword } from '../../utils/password.js'
import { assertValidEmail, assertValidPassword } from '../../utils/validation.js'
import type { AuthResponseDto, PublicUserDto } from './auth.types.js'

function toPublicUser(user: {
  id: string
  email: string
  createdAt: Date
  updatedAt: Date
}): PublicUserDto {
  return {
    id: user.id,
    email: user.email,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  }
}

function createAuthResponse(user: {
  id: string
  email: string
  createdAt: Date
  updatedAt: Date
}): AuthResponseDto {
  const publicUser = toPublicUser(user)
  return {
    user: publicUser,
    token: signAuthToken({ sub: publicUser.id, email: publicUser.email }),
  }
}

export async function registerUser(body: unknown): Promise<AuthResponseDto> {
  const payload = body as { email?: unknown; password?: unknown }
  assertValidEmail(payload.email)
  assertValidPassword(payload.password)

  try {
    const user = await prisma.user.create({
      data: {
        email: payload.email.trim().toLowerCase(),
        passwordHash: await hashPassword(payload.password),
      },
      select: {
        id: true,
        email: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    return createAuthResponse(user)
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new HttpError(409, 'user_already_exists', 'User already exists')
    }

    throw error
  }
}

export async function loginUser(body: unknown): Promise<AuthResponseDto> {
  const payload = body as { email?: unknown; password?: unknown }
  assertValidEmail(payload.email)
  assertValidPassword(payload.password)

  const user = await prisma.user.findUnique({
    where: { email: payload.email.trim().toLowerCase() },
  })

  if (!user || !(await comparePassword(payload.password, user.passwordHash))) {
    throw new HttpError(401, 'wrong_password', 'Wrong email or password')
  }

  return createAuthResponse(user)
}
