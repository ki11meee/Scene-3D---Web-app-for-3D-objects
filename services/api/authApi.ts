import { apiRequest } from './http'
import {
  localLoginRequest,
  localLogoutRequest,
  localMeRequest,
  localRegisterRequest,
} from './localDemoApi'
import { isLocalDemoApi } from './http'

export interface UserDto {
  id: string
  email: string
  createdAt: string
  updatedAt: string
}

export interface AuthResponseDto {
  user: UserDto
  token: string
}

export function registerRequest(email: string, password: string) {
  if (isLocalDemoApi()) {
    return Promise.resolve(localRegisterRequest(email, password))
  }

  return apiRequest<AuthResponseDto>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function loginRequest(email: string, password: string) {
  if (isLocalDemoApi()) {
    return Promise.resolve(localLoginRequest(email, password))
  }

  return apiRequest<AuthResponseDto>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function meRequest() {
  if (isLocalDemoApi()) {
    return Promise.resolve(localMeRequest())
  }

  return apiRequest<{ user: UserDto }>('/auth/me')
}

export function logoutRequest() {
  if (isLocalDemoApi()) {
    return Promise.resolve(localLogoutRequest())
  }

  return apiRequest<void>('/auth/logout', {
    method: 'POST',
  })
}
