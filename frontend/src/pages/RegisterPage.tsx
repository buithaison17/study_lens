import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircleIcon, CheckIcon, CircleIcon } from 'lucide-react'
import { AuthLayout } from '@/components/auth/AuthLayout'
import {
  FormErrorSummary,
  type ErrorSummaryItem,
} from '@/components/auth/FormErrorSummary'
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton'
import { PasswordInput } from '@/components/auth/PasswordInput'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import {
  getPasswordRules,
  hasFieldErrors,
  validateRegisterForm,
  type FieldErrors,
} from '@/lib/authValidation'
import { authService, AuthServiceError } from '@/services/authService'

export function RegisterPage() {
  const navigate = useNavigate()
  const errorSummaryRef = useRef<HTMLDivElement>(null)

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)

  const isBusy = isSubmitting || isGoogleLoading
  const passwordRules = getPasswordRules(password)

  const summaryItems: ErrorSummaryItem[] = [
    ...(fieldErrors.fullName
      ? [{ fieldId: 'register-name', message: fieldErrors.fullName }]
      : []),
    ...(fieldErrors.email
      ? [{ fieldId: 'register-email', message: fieldErrors.email }]
      : []),
    ...(fieldErrors.password
      ? [{ fieldId: 'register-password', message: fieldErrors.password }]
      : []),
  ]

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setServerError(null)

    const errors = validateRegisterForm({ fullName, email, password })
    setFieldErrors(errors)

    if (hasFieldErrors(errors)) {
      requestAnimationFrame(() => errorSummaryRef.current?.focus())
      return
    }

    setIsSubmitting(true)
    try {
      await authService.registerWithEmail({ fullName, email, password })
      navigate('/', { replace: true })
    } catch (error) {
      if (error instanceof AuthServiceError) {
        setServerError(error.message)
      } else {
        setServerError('Không thể tạo tài khoản lúc này. Vui lòng thử lại sau.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleGoogleRegister() {
    setServerError(null)
    setFieldErrors({})
    setIsGoogleLoading(true)
    try {
      await authService.loginWithGoogle()
      navigate('/', { replace: true })
    } catch {
      setServerError('Kết nối với Google chưa thành công. Vui lòng thử lại.')
    } finally {
      setIsGoogleLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Tạo tài khoản StudyLens"
      description="Bắt đầu xây lộ trình ôn tập, luyện quiz và bài tập tự luận ngay trên Dashboard."
      footer={
        <>
          Đã có tài khoản?{' '}
          <Link
            to="/login"
            className="font-medium text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Đăng nhập
          </Link>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <GoogleAuthButton
          label="Đăng ký nhanh với Google"
          isLoading={isGoogleLoading}
          disabled={isSubmitting}
          onClick={handleGoogleRegister}
        />

        <div className="relative flex items-center gap-3">
          <Separator className="flex-1" />
          <span className="shrink-0 text-xs text-muted-foreground">
            hoặc tạo bằng email
          </span>
          <Separator className="flex-1" />
        </div>

        <FormErrorSummary ref={errorSummaryRef} items={summaryItems} />

        {serverError ? (
          <div className="auth-alert-enter">
            <Alert
              variant="destructive"
              className="border-destructive/40 bg-destructive/5"
            >
              <AlertCircleIcon aria-hidden="true" />
              <AlertTitle>Không thể đăng ký tài khoản</AlertTitle>
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
          <FieldGroup className="gap-4">
            <Field data-invalid={Boolean(fieldErrors.fullName) || undefined}>
              <FieldLabel htmlFor="register-name">Họ và tên</FieldLabel>
              <Input
                id="register-name"
                name="fullName"
                type="text"
                autoComplete="name"
                placeholder="Nguyễn Minh Anh…"
                value={fullName}
                disabled={isBusy}
                aria-invalid={Boolean(fieldErrors.fullName) || undefined}
                aria-describedby={
                  fieldErrors.fullName ? 'register-name-error' : undefined
                }
                className="h-11 bg-card px-3 text-base sm:text-sm"
                onChange={(e) => {
                  setFullName(e.target.value)
                  if (fieldErrors.fullName) {
                    setFieldErrors((prev) => ({ ...prev, fullName: undefined }))
                  }
                }}
              />
              {fieldErrors.fullName ? (
                <FieldError id="register-name-error">
                  {fieldErrors.fullName}
                </FieldError>
              ) : null}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.email) || undefined}>
              <FieldLabel htmlFor="register-email">Email</FieldLabel>
              <Input
                id="register-email"
                name="email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                placeholder="banhoc@truong.edu.vn…"
                value={email}
                disabled={isBusy}
                aria-invalid={Boolean(fieldErrors.email) || undefined}
                aria-describedby={
                  fieldErrors.email ? 'register-email-error' : undefined
                }
                className="h-11 bg-card px-3 text-base sm:text-sm"
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }))
                  }
                }}
              />
              {fieldErrors.email ? (
                <FieldError id="register-email-error">
                  {fieldErrors.email}
                </FieldError>
              ) : null}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.password) || undefined}>
              <FieldLabel htmlFor="register-password">Mật khẩu</FieldLabel>
              <PasswordInput
                id="register-password"
                name="password"
                value={password}
                autoComplete="new-password"
                placeholder="Tạo mật khẩu dễ nhớ nhưng an toàn…"
                invalid={Boolean(fieldErrors.password)}
                disabled={isBusy}
                describedBy={
                  fieldErrors.password
                    ? 'register-password-error register-password-rules'
                    : 'register-password-rules'
                }
                onChange={(value) => {
                  setPassword(value)
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: undefined }))
                  }
                }}
              />
              {fieldErrors.password ? (
                <FieldError id="register-password-error">
                  {fieldErrors.password}
                </FieldError>
              ) : null}

              <ul
                id="register-password-rules"
                aria-label="Yêu cầu mật khẩu"
                className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1 text-xs"
              >
                {passwordRules.map((rule) => (
                  <li
                    key={rule.id}
                    className={
                      rule.passed
                        ? 'inline-flex items-center gap-1.5 font-medium text-primary'
                        : 'inline-flex items-center gap-1.5 text-muted-foreground'
                    }
                  >
                    {rule.passed ? (
                      <CheckIcon className="size-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <CircleIcon className="size-3 shrink-0" aria-hidden="true" />
                    )}
                    <span>{rule.label}</span>
                  </li>
                ))}
              </ul>
            </Field>
          </FieldGroup>

          <Button
            type="submit"
            size="lg"
            disabled={isBusy}
            className="auth-pressable h-11 w-full font-medium"
          >
            {isSubmitting ? <Spinner data-icon="inline-start" /> : null}
            {isSubmitting ? 'Đang tạo tài khoản…' : 'Tạo tài khoản StudyLens'}
          </Button>
        </form>
      </div>
    </AuthLayout>
  )
}
