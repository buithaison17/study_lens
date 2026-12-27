import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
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
import { loginSchema, type LoginFormValues } from '@/lib/authValidation'
import { AuthServiceError } from '@/services/authService'
import { useAuthStore } from '@/stores/useAuthStore'

export function LoginPage() {
  const navigate = useNavigate()
  const loginWithEmail = useAuthStore((s) => s.loginWithEmail)
  const loginWithGoogle = useAuthStore((s) => s.loginWithGoogle)
  const errorSummaryRef = useRef<HTMLDivElement>(null)

  const [serverError, setServerError] = useState<string | null>(null)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)

  const {
    register,
    control,
    handleSubmit,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const isBusy = isSubmitting || isGoogleLoading

  const summaryItems: ErrorSummaryItem[] = [
    ...(errors.email?.message
      ? [{ fieldId: 'login-email', message: errors.email.message }]
      : []),
    ...(errors.password?.message
      ? [{ fieldId: 'login-password', message: errors.password.message }]
      : []),
  ]

  async function onValid(values: LoginFormValues) {
    setServerError(null)
    try {
      await loginWithEmail(values)
      toast.success('Đăng nhập thành công!', {
        description: 'Chào mừng bạn quay lại StudyLens.',
      })
      navigate('/', { replace: true })
    } catch (error) {
      setServerError(
        error instanceof AuthServiceError
          ? error.message
          : 'Không thể đăng nhập lúc này. Vui lòng thử lại sau.',
      )
    }
  }

  function onInvalid() {
    requestAnimationFrame(() => errorSummaryRef.current?.focus())
  }

  async function handleGoogleLogin() {
    setServerError(null)
    clearErrors()
    setIsGoogleLoading(true)
    try {
      await loginWithGoogle()
      toast.success('Đăng nhập thành công!', {
        description: 'Chào mừng bạn quay lại StudyLens.',
      })
      navigate('/', { replace: true })
    } catch (error) {
      setServerError(
        error instanceof AuthServiceError
          ? error.message
          : 'Kết nối với Google chưa thành công. Vui lòng thử lại.',
      )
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

        <form
          onSubmit={(event) => void handleSubmit(onValid, onInvalid)(event)}
          noValidate
          className="flex flex-col gap-5"
        >
          <FieldGroup className="gap-4">
            <Field data-invalid={Boolean(errors.email) || undefined}>
              <FieldLabel htmlFor="login-email">Email</FieldLabel>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                placeholder="banhoc@truong.edu.vn…"
                disabled={isBusy}
                aria-invalid={Boolean(errors.email) || undefined}
                aria-describedby={errors.email ? 'login-email-error' : undefined}
                className="h-11 bg-card px-3 text-base sm:text-sm"
                {...register('email')}
              />
              {errors.email?.message ? (
                <FieldError id="login-email-error">
                  {errors.email.message}
                </FieldError>
              ) : null}
            </Field>

            <Field data-invalid={Boolean(errors.password) || undefined}>
              <div className="flex items-center justify-between gap-2">
                <FieldLabel htmlFor="login-password">Mật khẩu</FieldLabel>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  Quên mật khẩu?
                </Link>
              </div>
              <Controller
                control={control}
                name="password"
                render={({ field }) => (
                  <PasswordInput
                    id="login-password"
                    name={field.name}
                    value={field.value}
                    autoComplete="current-password"
                    placeholder="Nhập mật khẩu của bạn…"
                    invalid={Boolean(errors.password)}
                    disabled={isBusy}
                    describedBy={
                      errors.password ? 'login-password-error' : undefined
                    }
                    onChange={field.onChange}
                  />
                )}
              />
              {errors.password?.message ? (
                <FieldError id="login-password-error">
                  {errors.password.message}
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
