import { create } from 'zustand'
import {
  authService,
  type AuthUser,
  type LoginPayload,
  type RegisterPayload,
} from '@/services/authService'

interface AuthStoreState {
  user: AuthUser | null
  isChecking: boolean
  verifySession: () => Promise<AuthUser | null>
  loginWithEmail: (payload: LoginPayload) => Promise<AuthUser>
  registerWithEmail: (payload: RegisterPayload) => Promise<AuthUser>
  loginWithGoogle: (idToken?: string) => Promise<AuthUser>
  logout: () => void
}

export const useAuthStore = create<AuthStoreState>((set) => ({
  user: authService.getCurrentUser(),
  isChecking: !authService.getCurrentUser(),

  async verifySession() {
    const verified = await authService.verifySession()
    set({ user: verified, isChecking: false })
    return verified
  },

  async loginWithEmail(payload) {
    const user = await authService.loginWithEmail(payload)
    set({ user, isChecking: false })
    return user
  },

  async registerWithEmail(payload) {
    const user = await authService.registerWithEmail(payload)
    set({ user, isChecking: false })
    return user
  },

  async loginWithGoogle(idToken) {
    const user = await authService.loginWithGoogle(idToken)
    set({ user, isChecking: false })
    return user
  },

  logout() {
    authService.logout()
    set({ user: null, isChecking: false })
  },
}))
