export interface FieldErrors {
  fullName?: string
  email?: string
  password?: string
}

export interface PasswordRuleStatus {
  id: string
  label: string
  passed: boolean
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateEmail(email: string): string | undefined {
  const trimmed = email.trim()
  if (!trimmed) {
    return 'Vui lòng nhập địa chỉ email.'
  }
  if (!EMAIL_PATTERN.test(trimmed)) {
    return 'Địa chỉ email chưa đúng định dạng (ví dụ: ten@studylens.vn).'
  }
  return undefined
}

export function validateLoginForm(values: {
  email: string
  password: string
}): FieldErrors {
  const errors: FieldErrors = {}
  const emailError = validateEmail(values.email)
  if (emailError) errors.email = emailError

  if (!values.password) {
    errors.password = 'Vui lòng nhập mật khẩu.'
  }
  return errors
}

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

export function validateRegisterForm(values: {
  fullName: string
  email: string
  password: string
}): FieldErrors {
  const errors: FieldErrors = {}

  if (!values.fullName.trim()) {
    errors.fullName = 'Vui lòng nhập họ và tên của bạn.'
  } else if (values.fullName.trim().length < 2) {
    errors.fullName = 'Họ và tên cần có ít nhất 2 ký tự.'
  }

  const emailError = validateEmail(values.email)
  if (emailError) errors.email = emailError

  if (!values.password) {
    errors.password = 'Vui lòng tạo mật khẩu cho tài khoản.'
  } else {
    const failedRule = getPasswordRules(values.password).find((r) => !r.passed)
    if (failedRule) {
      errors.password = `Mật khẩu chưa đạt yêu cầu: ${failedRule.label.toLowerCase()}.`
    }
  }

  return errors
}

export function hasFieldErrors(errors: FieldErrors): boolean {
  return Boolean(errors.fullName || errors.email || errors.password)
}
