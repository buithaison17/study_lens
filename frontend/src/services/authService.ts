import { ApiClientError, apiClient, tokenStorage } from '@/lib/apiClient'

export interface AuthUser {
  id: string
  fullName: string
  email: string
  provider: 'email' | 'google'
}

export interface LoginPayload {
  email: string
  password: string
}

export interface RegisterPayload {
  fullName: string
  email: string
  password: string
}

export interface ResetPasswordPayload {
  token: string
  newPassword: string
}

interface AuthResponseDto {
  accessToken: string
  refreshToken: string
  tokenType: string
  expiresIn: number
  user: AuthUser
}

export type AuthErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_ALREADY_EXISTS'
  | 'OAUTH_FAILED'
  | 'INVALID_TOKEN'
  | 'TOKEN_EXPIRED'
  | 'VALIDATION_ERROR'
  | 'NETWORK_ERROR'

const KNOWN_CODES = new Set<AuthErrorCode>([
  'INVALID_CREDENTIALS',
  'EMAIL_ALREADY_EXISTS',
  'OAUTH_FAILED',
  'INVALID_TOKEN',
  'TOKEN_EXPIRED',
  'VALIDATION_ERROR',
  'NETWORK_ERROR',
])

export class AuthServiceError extends Error {
  readonly code: AuthErrorCode
  readonly fieldErrors?: Record<string, string>

  constructor(
    code: AuthErrorCode,
    message: string,
    fieldErrors?: Record<string, string>,
  ) {
    super(message)
    this.name = 'AuthServiceError'
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

const SESSION_KEY = 'studylens_auth_user'
const PUBLIC_CONFIG = { skipAuth: true } as Record<string, unknown>

function saveSession(user: AuthUser): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(user))
  } catch {
    // Ignore storage errors
  }
}

function persistAuth(dto: AuthResponseDto): AuthUser {
  tokenStorage.saveTokens(dto.accessToken, dto.refreshToken)
  saveSession(dto.user)
  return dto.user
}

function wrapError(error: unknown): never {
  if (error instanceof AuthServiceError) throw error
  if (error instanceof ApiClientError) {
    const code = KNOWN_CODES.has(error.code as AuthErrorCode)
      ? (error.code as AuthErrorCode)
      : 'NETWORK_ERROR'
    throw new AuthServiceError(code, error.message, error.fieldErrors)
  }
  throw new AuthServiceError(
    'NETWORK_ERROR',
    'Không thể kết nối tới máy chủ StudyLens. Vui lòng thử lại sau.',
  )
}

export const authService = {
  getCurrentUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY)
      return raw ? (JSON.parse(raw) as AuthUser) : null
    } catch {
      return null
    }
  },

  getAccessToken(): string | null {
    return tokenStorage.getAccessToken()
  },

  async verifySession(): Promise<AuthUser | null> {
    const hasSessionHint = Boolean(
      tokenStorage.getAccessToken() ||
        tokenStorage.getRefreshToken() ||
        this.getCurrentUser(),
    )
    if (!hasSessionHint) return null

    try {
      const { data } = await apiClient.get<AuthUser>('/api/v1/auth/me')
      saveSession(data)
      return data
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        tokenStorage.clearAll()
        return null
      }
      return this.getCurrentUser()
    }
  },

  logout(): void {
    const refreshToken = tokenStorage.getRefreshToken()
    tokenStorage.clearAll()
    void apiClient
      .post('/api/v1/auth/logout', refreshToken ? { refreshToken } : {}, PUBLIC_CONFIG)
      .catch(() => {})
  },

  async loginWithEmail(payload: LoginPayload): Promise<AuthUser> {
    try {
      const { data } = await apiClient.post<AuthResponseDto>(
        '/api/v1/auth/login',
        { email: payload.email.trim(), password: payload.password },
        PUBLIC_CONFIG,
      )
      return persistAuth(data)
    } catch (error) {
      wrapError(error)
    }
  },

  async registerWithEmail(payload: RegisterPayload): Promise<AuthUser> {
    try {
      const { data } = await apiClient.post<AuthResponseDto>(
        '/api/v1/auth/register',
        {
          fullName: payload.fullName.trim(),
          email: payload.email.trim(),
          password: payload.password,
        },
        PUBLIC_CONFIG,
      )
      return persistAuth(data)
    } catch (error) {
      wrapError(error)
    }
  },

  async loginWithGoogle(idToken?: string): Promise<AuthUser> {
    if (!idToken) {
      throw new AuthServiceError(
        'OAUTH_FAILED',
        'Đăng nhập Google chưa được cấu hình (thiếu VITE_GOOGLE_CLIENT_ID). Vui lòng đăng nhập bằng email.',
      )
    }
    try {
      const { data } = await apiClient.post<AuthResponseDto>(
        '/api/v1/auth/google',
        { idToken },
        PUBLIC_CONFIG,
      )
      return persistAuth(data)
    } catch (error) {
      wrapError(error)
    }
  },

  async requestPasswordReset(email: string): Promise<void> {
    try {
      await apiClient.post(
        '/api/v1/auth/forgot-password',
        { email: email.trim() },
        PUBLIC_CONFIG,
      )
    } catch (error) {
      wrapError(error)
    }
  },

  async resetPassword(payload: ResetPasswordPayload): Promise<void> {
    try {
      await apiClient.post(
        '/api/v1/auth/reset-password',
        { token: payload.token.trim(), newPassword: payload.newPassword },
        PUBLIC_CONFIG,
      )
    } catch (error) {
      wrapError(error)
    }
  },
}
