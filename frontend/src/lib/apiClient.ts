import axios, {
  AxiosError,
  type InternalAxiosRequestConfig,
} from 'axios'

const ACCESS_TOKEN_KEY = 'studylens_access_token'
const REFRESH_TOKEN_KEY = 'studylens_refresh_token'
const SESSION_USER_KEY = 'studylens_auth_user'

export interface BackendApiErrorPayload {
  code?: string
  message?: string
  timestamp?: string
  fieldErrors?: Record<string, string>
}

export class ApiClientError extends Error {
  readonly status: number
  readonly code: string
  readonly fieldErrors?: Record<string, string>

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors?: Record<string, string>,
  ) {
    super(message)
    this.name = 'ApiClientError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retried?: boolean
  skipAuth?: boolean
}

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL
  return configured ? configured.replace(/\/+$/, '') : ''
}

export const tokenStorage = {
  getAccessToken: () => readStorage(ACCESS_TOKEN_KEY),
  getRefreshToken: () => readStorage(REFRESH_TOKEN_KEY),
  saveTokens(accessToken: string, refreshToken?: string | null): void {
    writeStorage(ACCESS_TOKEN_KEY, accessToken)
    if (refreshToken) writeStorage(REFRESH_TOKEN_KEY, refreshToken)
  },
  clearAll(): void {
    removeStorage(ACCESS_TOKEN_KEY)
    removeStorage(REFRESH_TOKEN_KEY)
    removeStorage(SESSION_USER_KEY)
  },
}

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Ignore storage quota errors
  }
}

function removeStorage(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    // Ignore storage errors
  }
}

const refreshHttp = axios.create({
  baseURL: getApiBaseUrl(),
  withCredentials: true,
  headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
})

export const apiClient = axios.create({
  baseURL: getApiBaseUrl(),
  withCredentials: true,
  headers: { Accept: 'application/json' },
})

let inFlightRefresh: Promise<boolean> | null = null

async function refreshSessionTokens(): Promise<boolean> {
  if (inFlightRefresh) return inFlightRefresh

  inFlightRefresh = (async () => {
    try {
      const refreshToken = tokenStorage.getRefreshToken()
      const { data } = await refreshHttp.post<{
        accessToken?: string
        refreshToken?: string
        user?: unknown
      }>('/api/v1/auth/refresh', refreshToken ? { refreshToken } : {})

      if (!data.accessToken) {
        tokenStorage.clearAll()
        return false
      }

      tokenStorage.saveTokens(data.accessToken, data.refreshToken)
      if (data.user) writeStorage(SESSION_USER_KEY, JSON.stringify(data.user))
      return true
    } catch {
      tokenStorage.clearAll()
      return false
    } finally {
      inFlightRefresh = null
    }
  })()

  return inFlightRefresh
}

apiClient.interceptors.request.use((config) => {
  const retryConfig = config as RetryableRequestConfig
  if (!retryConfig.skipAuth) {
    const token = tokenStorage.getAccessToken()
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error)) {
      return Promise.reject(
        new ApiClientError(
          0,
          'NETWORK_ERROR',
          'Không thể kết nối tới máy chủ StudyLens. Vui lòng thử lại sau.',
        ),
      )
    }

    const config = error.config as RetryableRequestConfig | undefined
    if (
      error.response?.status === 401 &&
      config &&
      !config.skipAuth &&
      !config._retried
    ) {
      config._retried = true
      const refreshed = await refreshSessionTokens()
      if (refreshed) {
        return apiClient(config)
      }
    }

    return Promise.reject(toApiClientError(error))
  },
)

function toApiClientError(error: AxiosError<BackendApiErrorPayload>): ApiClientError {
  if (!error.response) {
    return new ApiClientError(
      0,
      'NETWORK_ERROR',
      'Không thể kết nối tới máy chủ StudyLens. Vui lòng kiểm tra kết nối mạng hoặc backend đang chạy.',
    )
  }

  const data = error.response.data
  return new ApiClientError(
    error.response.status,
    data?.code || 'INTERNAL_ERROR',
    data?.message || 'Đã xảy ra lỗi khi kết nối máy chủ.',
    data?.fieldErrors,
  )
}
