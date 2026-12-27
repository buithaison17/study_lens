import { z } from 'zod'

export interface PasswordRuleStatus {
  id: string
  label: string
  passed: boolean
}

const emailField = z
  .string()
  .trim()
  .min(1, 'Vui lòng nhập địa chỉ email.')
  .pipe(
    z.email('Địa chỉ email chưa đúng định dạng (ví dụ: ten@studylens.vn).'),
  )

const strongPasswordField = z
  .string()
  .min(1, 'Vui lòng nhập mật khẩu.')
  .min(8, 'Mật khẩu chưa đạt yêu cầu: ít nhất 8 ký tự.')
  .refine(
    (val) => /[A-Za-zÀ-ỹ]/.test(val) && /\d/.test(val),
    'Mật khẩu chưa đạt yêu cầu: có cả chữ cái và chữ số.',
  )

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Vui lòng nhập mật khẩu.'),
})

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập họ và tên của bạn.')
    .min(2, 'Họ và tên cần có ít nhất 2 ký tự.'),
  email: emailField,
  password: strongPasswordField,
})

export const forgotPasswordSchema = z.object({
  email: emailField,
})

export const resetPasswordSchema = z
  .object({
    token: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập hoặc mở liên kết có mã đặt lại mật khẩu.'),
    newPassword: strongPasswordField,
    confirmPassword: z.string().min(1, 'Vui lòng nhập lại mật khẩu mới.'),
  })
  .refine((data) => data.confirmPassword === data.newPassword, {
    path: ['confirmPassword'],
    message: 'Mật khẩu xác nhận chưa trùng khớp.',
  })

export type LoginFormValues = z.infer<typeof loginSchema>
export type RegisterFormValues = z.infer<typeof registerSchema>
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>

export function getPasswordRules(password: string): PasswordRuleStatus[] {
  return [
    {
      id: 'length',
      label: 'Ít nhất 8 ký tự',
      passed: password.length >= 8,
    },
    {
      id: 'letter-number',
      label: 'Có cả chữ cái và chữ số',
      passed: /[A-Za-zÀ-ỹ]/.test(password) && /\d/.test(password),
    },
  ]
}
