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

export class AuthServiceError extends Error {
  readonly code:
    | 'INVALID_CREDENTIALS'
    | 'EMAIL_ALREADY_EXISTS'
    | 'OAUTH_FAILED'
    | 'NETWORK_ERROR'

  constructor(
    code:
      | 'INVALID_CREDENTIALS'
      | 'EMAIL_ALREADY_EXISTS'
      | 'OAUTH_FAILED'
      | 'NETWORK_ERROR',
    message: string,
  ) {
    super(message)
    this.name = 'AuthServiceError'
    this.code = code
  }
}

const SESSION_KEY = 'studylens_auth_user'
const USERS_KEY = 'studylens_mock_users'

interface StoredAccount extends AuthUser {
  password?: string
}

function readStoredUsers(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(USERS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeStoredUsers(users: StoredAccount[]): void {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users))
  } catch {
    // Ignore storage quota errors in mock mode
  }
}

function saveSession(user: AuthUser): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(user))
  } catch {
    // Ignore storage errors
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export const authService = {
  getCurrentUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY)
      if (!raw) return null
      return JSON.parse(raw) as AuthUser
    } catch {
      return null
    }
  },

  logout(): void {
    try {
      localStorage.removeItem(SESSION_KEY)
    } catch {
      // Ignore storage errors
    }
  },

  async loginWithEmail(payload: LoginPayload): Promise<AuthUser> {
    await delay(550)
    const normalizedEmail = payload.email.trim().toLowerCase()

    // Demo trigger for testing invalid credential feedback
    if (normalizedEmail === 'loi@studylens.vn') {
      throw new AuthServiceError(
        'INVALID_CREDENTIALS',
        'Email hoặc mật khẩu chưa chính xác. Vui lòng kiểm tra lại hoặc đặt lại mật khẩu.',
      )
    }

    const users = readStoredUsers()
    const matched = users.find((u) => u.email.toLowerCase() === normalizedEmail)

    if (matched) {
      if (matched.password && matched.password !== payload.password) {
        throw new AuthServiceError(
          'INVALID_CREDENTIALS',
          'Email hoặc mật khẩu chưa chính xác. Vui lòng kiểm tra lại hoặc đặt lại mật khẩu.',
        )
      }
      const sessionUser: AuthUser = {
        id: matched.id,
        fullName: matched.fullName,
        email: matched.email,
        provider: matched.provider,
      }
      saveSession(sessionUser)
      return sessionUser
    }

    // In mock mode, allow immediate login with any valid email/password so reviewers can test end-to-end
    const inferredName = normalizedEmail.split('@')[0] || 'Bạn học'
    const user: AuthUser = {
      id: `user_${Date.now()}`,
      fullName: inferredName.charAt(0).toUpperCase() + inferredName.slice(1),
      email: normalizedEmail,
      provider: 'email',
    }
    saveSession(user)
    return user
  },

  async registerWithEmail(payload: RegisterPayload): Promise<AuthUser> {
    await delay(650)
    const normalizedEmail = payload.email.trim().toLowerCase()

    const users = readStoredUsers()
    const exists = users.some((u) => u.email.toLowerCase() === normalizedEmail)
    if (exists) {
      throw new AuthServiceError(
        'EMAIL_ALREADY_EXISTS',
        'Email này đã được đăng ký tài khoản StudyLens. Hãy đăng nhập hoặc dùng email khác.',
      )
    }

    const newAccount: StoredAccount = {
      id: `user_${Date.now()}`,
      fullName: payload.fullName.trim(),
      email: normalizedEmail,
      provider: 'email',
      password: payload.password,
    }
    writeStoredUsers([...users, newAccount])

    const sessionUser: AuthUser = {
      id: newAccount.id,
      fullName: newAccount.fullName,
      email: newAccount.email,
      provider: 'email',
    }
    saveSession(sessionUser)
    return sessionUser
  },

  async loginWithGoogle(): Promise<AuthUser> {
    await delay(600)
    const user: AuthUser = {
      id: 'google_demo_user',
      fullName: 'Minh Anh Nguyễn',
      email: 'minhanh.study@gmail.com',
      provider: 'google',
    }
    saveSession(user)
    return user
  },

  async requestPasswordReset(_email: string): Promise<void> {
    await delay(550)
  },
}
