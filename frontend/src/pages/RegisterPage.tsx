import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Controller, useForm, useWatch } from 'react-hook-form'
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
import { PasswordRulesList } from '@/components/auth/PasswordRulesList'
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
import { registerSchema, type RegisterFormValues } from '@/lib/authValidation'
import { AuthServiceError } from '@/services/authService'
import { useAuthStore } from '@/stores/useAuthStore'

export function RegisterPage() {
  const navigate = useNavigate()
  const registerWithEmail = useAuthStore((s) => s.registerWithEmail)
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
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', password: '' },
  })

  const passwordValue = useWatch({ control, name: 'password', defaultValue: '' })
  const isBusy = isSubmitting || isGoogleLoading

  const summaryItems: ErrorSummaryItem[] = [
    ...(errors.fullName?.message
      ? [{ fieldId: 'register-name', message: errors.fullName.message }]
      : []),
    ...(errors.email?.message
      ? [{ fieldId: 'register-email', message: errors.email.message }]
      : []),
    ...(errors.password?.message
      ? [{ fieldId: 'register-password', message: errors.password.message }]
      : []),
  ]

  async function onValid(values: RegisterFormValues) {
    setServerError(null)
    try {
      await registerWithEmail(values)
      toast.success('Đăng ký thành công!', {
        description: 'Tài khoản StudyLens đã được tạo. Vui lòng đăng nhập.',
      })
      navigate('/login', { replace: true })
    } catch (error) {
      setServerError(
        error instanceof AuthServiceError
          ? error.message
          : 'Không thể tạo tài khoản lúc này. Vui lòng thử lại sau.',
      )
    }
  }

  function onInvalid() {
    requestAnimationFrame(() => errorSummaryRef.current?.focus())
  }

  async function handleGoogleRegister() {
    setServerError(null)
    clearErrors()
    setIsGoogleLoading(true)
    try {
      await loginWithGoogle()
      toast.success('Đăng nhập thành công!', {
        description: 'Chào mừng bạn đến với StudyLens.',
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

        <form
          onSubmit={(event) => void handleSubmit(onValid, onInvalid)(event)}
          noValidate
          className="flex flex-col gap-5"
        >
          <FieldGroup className="gap-4">
            <Field data-invalid={Boolean(errors.fullName) || undefined}>
              <FieldLabel htmlFor="register-name">Họ và tên</FieldLabel>
              <Input
                id="register-name"
                type="text"
                autoComplete="name"
                placeholder="Nguyễn Minh Anh…"
                disabled={isBusy}
                aria-invalid={Boolean(errors.fullName) || undefined}
                aria-describedby={
                  errors.fullName ? 'register-name-error' : undefined
                }
                className="h-11 bg-card px-3 text-base sm:text-sm"
                {...register('fullName')}
              />
              {errors.fullName?.message ? (
                <FieldError id="register-name-error">
                  {errors.fullName.message}
                </FieldError>
              ) : null}
            </Field>

            <Field data-invalid={Boolean(errors.email) || undefined}>
              <FieldLabel htmlFor="register-email">Email</FieldLabel>
              <Input
                id="register-email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                placeholder="banhoc@truong.edu.vn…"
                disabled={isBusy}
                aria-invalid={Boolean(errors.email) || undefined}
                aria-describedby={
                  errors.email ? 'register-email-error' : undefined
                }
                className="h-11 bg-card px-3 text-base sm:text-sm"
                {...register('email')}
              />
              {errors.email?.message ? (
                <FieldError id="register-email-error">
                  {errors.email.message}
                </FieldError>
              ) : null}
            </Field>

            <Field data-invalid={Boolean(errors.password) || undefined}>
              <FieldLabel htmlFor="register-password">Mật khẩu</FieldLabel>
              <Controller
                control={control}
                name="password"
                render={({ field }) => (
                  <PasswordInput
                    id="register-password"
                    name={field.name}
                    value={field.value}
                    autoComplete="new-password"
                    placeholder="Tạo mật khẩu dễ nhớ nhưng an toàn…"
                    invalid={Boolean(errors.password)}
                    disabled={isBusy}
                    describedBy={
                      errors.password
                        ? 'register-password-error register-password-rules'
                        : 'register-password-rules'
                    }
                    onChange={field.onChange}
                  />
                )}
              />
              {errors.password?.message ? (
                <FieldError id="register-password-error">
                  {errors.password.message}
                </FieldError>
              ) : null}
              <PasswordRulesList
                id="register-password-rules"
                password={passwordValue}
              />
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
