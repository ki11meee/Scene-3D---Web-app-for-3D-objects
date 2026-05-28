import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { loginRequest, logoutRequest, meRequest, registerRequest, type UserDto } from '~/services/api/authApi'
import { ApiError } from '~/services/api/http'
import { useUiStore } from '~/stores/ui'

type PendingAction = (() => void | Promise<void>) | null

function toReadableAuthError(error: unknown) {
  if (!(error instanceof ApiError)) {
    return 'Request failed'
  }

  switch (error.code) {
    case 'invalid_email':
      return 'Invalid email'
    case 'invalid_password':
      return 'Password must contain at least 6 characters'
    case 'user_already_exists':
      return 'User already exists'
    case 'wrong_password':
      return 'Wrong email or password'
    case 'unauthorized':
      return 'Unauthorized'
    default:
      return error.message
  }
}

export const useAuthStore = defineStore('auth', () => {
  const currentUser = ref<UserDto | null>(null)
  const token = ref<string | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const pendingAction = ref<PendingAction>(null)

  const isAuthenticated = computed(() => Boolean(currentUser.value && token.value))

  function persistAuth(nextToken: string, user: UserDto) {
    token.value = nextToken
    currentUser.value = user

    if (process.client) {
      localStorage.setItem('auth_token', nextToken)
    }
  }

  function clearAuth() {
    token.value = null
    currentUser.value = null

    if (process.client) {
      localStorage.removeItem('auth_token')
    }
  }

  async function init() {
    if (!process.client) return

    const storedToken = localStorage.getItem('auth_token')
    if (!storedToken) return

    token.value = storedToken

    try {
      const response = await meRequest()
      currentUser.value = response.user
    } catch {
      clearAuth()
    }
  }

  async function login(email: string, password: string) {
    loading.value = true
    error.value = null

    try {
      const response = await loginRequest(email, password)
      persistAuth(response.token, response.user)
      await runPendingAction()
    } catch (requestError) {
      error.value = toReadableAuthError(requestError)
      throw requestError
    } finally {
      loading.value = false
    }
  }

  async function register(email: string, password: string) {
    loading.value = true
    error.value = null

    try {
      const response = await registerRequest(email, password)
      persistAuth(response.token, response.user)
      await runPendingAction()
    } catch (requestError) {
      error.value = toReadableAuthError(requestError)
      throw requestError
    } finally {
      loading.value = false
    }
  }

  async function logout() {
    try {
      if (token.value) {
        await logoutRequest()
      }
    } finally {
      clearAuth()
    }
  }

  function requireAuth(action?: () => void | Promise<void>) {
    if (isAuthenticated.value) {
      return true
    }

    pendingAction.value = action ?? null
    useUiStore().openPanel('auth')
    return false
  }

  async function runPendingAction() {
    const action = pendingAction.value
    pendingAction.value = null
    useUiStore().closePanel()

    if (action) {
      await action()
    }
  }

  return {
    currentUser,
    token,
    loading,
    error,
    isAuthenticated,
    init,
    login,
    register,
    logout,
    requireAuth,
  }
})
