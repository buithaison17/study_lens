import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircleIcon } from 'lucide-react'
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
  hasFieldErrors,
  validateLoginForm,
  type FieldErrors,
} from '@/lib/authValidation'
import { authService, AuthServiceError } from '@/services/authService'

export function LoginPage() {
  const navigate = useNavigate()
  const errorSummaryRef = useRef<HTMLDivElement>(null)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)

  const isBusy = isSubmitting || isGoogleLoading

  const summaryItems: ErrorSummaryItem[] = [
    ...(fieldErrors.email
      ? [{ fieldId: 'login-email', message: fieldErrors.email }]
      : []),
    ...(fieldErrors.password
      ? [{ fieldId: 'login-password', message: fieldErrors.password }]
      : []),
  ]

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setServerError(null)

    const errors = validateLoginForm({ email, password })
    setFieldErrors(errors)

    if (hasFieldErrors(errors)) {
      requestAnimationFrame(() => errorSummaryRef.current?.focus())
      return
    }

    setIsSubmitting(true)
    try {
      await authService.loginWithEmail({ email, password })
      navigate('/', { replace: true })
    } catch (error) {
      if (error instanceof AuthServiceError) {
        setServerError(error.message)
      } else {
        setServerError('Không thể đăng nhập lúc này. Vui lòng thử lại sau.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleGoogleLogin() {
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
      title="Đăng nhập StudyLens"
      description="Tiếp tục lộ trình ôn tập, bài quiz và bài tập tự luận của bạn."
      footer={
        <>
          Chưa có tài khoản?{' '}
          <Link
            to="/register"
            className="font-medium text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Đăng ký miễn phí
          </Link>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <GoogleAuthButton
          label="Tiếp tục với Google"
          isLoading={isGoogleLoading}
          disabled={isSubmitting}
          onClick={handleGoogleLogin}
        />

        <div className="relative flex items-center gap-3">
          <Separator className="flex-1" />
          <span className="shrink-0 text-xs text-muted-foreground">
            hoặc đăng nhập bằng email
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
              <AlertTitle>Đăng nhập chưa thành công</AlertTitle>
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
          <FieldGroup className="gap-4">
            <Field data-invalid={Boolean(fieldErrors.email) || undefined}>
              <FieldLabel htmlFor="login-email">Email</FieldLabel>
              <Input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                placeholder="banhoc@truong.edu.vn…"
                value={email}
                disabled={isBusy}
                aria-invalid={Boolean(fieldErrors.email) || undefined}
                aria-describedby={
                  fieldErrors.email ? 'login-email-error' : undefined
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
                <FieldError id="login-email-error">
                  {fieldErrors.email}
                </FieldError>
              ) : null}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.password) || undefined}>
              <div className="flex items-center justify-between gap-2">
                <FieldLabel htmlFor="login-password">Mật khẩu</FieldLabel>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  Quên mật khẩu?
                </Link>
              </div>
              <PasswordInput
                id="login-password"
                name="password"
                value={password}
                autoComplete="current-password"
                placeholder="Nhập mật khẩu của bạn…"
                invalid={Boolean(fieldErrors.password)}
                disabled={isBusy}
                describedBy={
                  fieldErrors.password ? 'login-password-error' : undefined
                }
                onChange={(value) => {
                  setPassword(value)
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: undefined }))
                  }
                }}
              />
              {fieldErrors.password ? (
                <FieldError id="login-password-error">
                  {fieldErrors.password}
                </FieldError>
              ) : null}
            </Field>
          </FieldGroup>

          <Button
            type="submit"
            size="lg"
            disabled={isBusy}
            className="auth-pressable h-11 w-full font-medium"
          >
            {isSubmitting ? <Spinner data-icon="inline-start" /> : null}
            {isSubmitting ? 'Đang đăng nhập…' : 'Đăng nhập'}
          </Button>
        </form>
      </div>
    </AuthLayout>
  )
}
