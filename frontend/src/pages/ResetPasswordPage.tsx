import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircleIcon, ArrowLeftIcon, CheckCircle2Icon } from 'lucide-react'
import { AuthLayout } from '@/components/auth/AuthLayout'
import {
  FormErrorSummary,
  type ErrorSummaryItem,
} from '@/components/auth/FormErrorSummary'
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
import { Spinner } from '@/components/ui/spinner'
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '@/lib/authValidation'
import { authService, AuthServiceError } from '@/services/authService'

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const initialToken = searchParams.get('token') ?? ''
  const hasUrlToken = Boolean(initialToken.trim())

  const errorSummaryRef = useRef<HTMLDivElement>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [isSuccess, setIsSuccess] = useState(false)

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      token: initialToken,
      newPassword: '',
      confirmPassword: '',
    },
  })

  const newPasswordValue = useWatch({
    control,
    name: 'newPassword',
    defaultValue: '',
  })

  const summaryItems: ErrorSummaryItem[] = [
    ...(errors.token?.message
      ? [{ fieldId: 'reset-token', message: errors.token.message }]
      : []),
    ...(errors.newPassword?.message
      ? [{ fieldId: 'reset-password', message: errors.newPassword.message }]
      : []),
    ...(errors.confirmPassword?.message
      ? [
          {
            fieldId: 'reset-confirm-password',
            message: errors.confirmPassword.message,
          },
        ]
      : []),
  ]

  async function onValid({ token, newPassword }: ResetPasswordFormValues) {
    setServerError(null)
    try {
      await authService.resetPassword({ token, newPassword })
      setIsSuccess(true)
    } catch (error) {
      setServerError(
        error instanceof AuthServiceError
          ? error.message
          : 'Không thể đặt lại mật khẩu lúc này. Vui lòng thử lại sau.',
      )
    }
  }

  function onInvalid() {
    requestAnimationFrame(() => errorSummaryRef.current?.focus())
  }

  return (
    <AuthLayout
      title="Tạo mật khẩu mới"
      description="Nhập mật khẩu mới cho tài khoản StudyLens của bạn. Tất cả phiên đăng nhập cũ sẽ được đăng xuất an toàn."
      footer={
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ArrowLeftIcon className="size-4" aria-hidden="true" />
          Quay lại đăng nhập
        </Link>
      }
    >
      {isSuccess ? (
        <div className="auth-alert-enter flex flex-col gap-5">
          <Alert className="border-primary/30 bg-secondary text-secondary-foreground">
            <CheckCircle2Icon aria-hidden="true" />
            <AlertTitle>Đặt lại mật khẩu thành công</AlertTitle>
            <AlertDescription className="text-secondary-foreground/90">
              Mật khẩu của bạn đã được cập nhật. Hãy đăng nhập lại bằng mật khẩu
              mới.
            </AlertDescription>
          </Alert>

          <Button
            size="lg"
            className="auth-pressable h-11 w-full font-medium"
            render={<Link to="/login" />}
          >
            Đi tới trang đăng nhập
          </Button>
        </div>
      ) : (
        <form
          onSubmit={(event) => void handleSubmit(onValid, onInvalid)(event)}
          noValidate
          className="flex flex-col gap-5"
        >
          <FormErrorSummary ref={errorSummaryRef} items={summaryItems} />

          {serverError ? (
            <div className="auth-alert-enter">
              <Alert
                variant="destructive"
                className="border-destructive/40 bg-destructive/5"
              >
                <AlertCircleIcon aria-hidden="true" />
                <AlertTitle>Đặt lại mật khẩu chưa thành công</AlertTitle>
                <AlertDescription>{serverError}</AlertDescription>
              </Alert>
            </div>
          ) : null}

          <FieldGroup className="gap-4">
            {!hasUrlToken ? (
              <Field data-invalid={Boolean(errors.token) || undefined}>
                <FieldLabel htmlFor="reset-token">
                  Mã đặt lại mật khẩu
                </FieldLabel>
                <Input
                  id="reset-token"
                  type="text"
                  spellCheck={false}
                  placeholder="Dán mã xác nhận từ email…"
                  disabled={isSubmitting}
                  aria-invalid={Boolean(errors.token) || undefined}
                  aria-describedby={
                    errors.token ? 'reset-token-error' : undefined
                  }
                  className="h-11 bg-card px-3 text-base sm:text-sm"
                  {...register('token')}
                />
                {errors.token?.message ? (
                  <FieldError id="reset-token-error">
                    {errors.token.message}
                  </FieldError>
                ) : null}
              </Field>
            ) : null}

            <Field data-invalid={Boolean(errors.newPassword) || undefined}>
              <FieldLabel htmlFor="reset-password">Mật khẩu mới</FieldLabel>
              <Controller
                control={control}
                name="newPassword"
                render={({ field }) => (
                  <PasswordInput
                    id="reset-password"
                    name={field.name}
                    value={field.value}
                    autoComplete="new-password"
                    placeholder="Nhập mật khẩu mới…"
                    invalid={Boolean(errors.newPassword)}
                    disabled={isSubmitting}
                    describedBy={
                      errors.newPassword
                        ? 'reset-password-error reset-password-rules'
                        : 'reset-password-rules'
                    }
                    onChange={field.onChange}
                  />
                )}
              />
              {errors.newPassword?.message ? (
                <FieldError id="reset-password-error">
                  {errors.newPassword.message}
                </FieldError>
              ) : null}
              <PasswordRulesList
                id="reset-password-rules"
                password={newPasswordValue}
                ariaLabel="Yêu cầu mật khẩu mới"
              />
            </Field>

            <Field data-invalid={Boolean(errors.confirmPassword) || undefined}>
              <FieldLabel htmlFor="reset-confirm-password">
                Xác nhận mật khẩu mới
              </FieldLabel>
              <Controller
                control={control}
                name="confirmPassword"
                render={({ field }) => (
                  <PasswordInput
                    id="reset-confirm-password"
                    name={field.name}
                    value={field.value}
                    autoComplete="new-password"
                    placeholder="Nhập lại mật khẩu mới…"
                    invalid={Boolean(errors.confirmPassword)}
                    disabled={isSubmitting}
                    describedBy={
                      errors.confirmPassword
                        ? 'reset-confirm-password-error'
                        : undefined
                    }
                    onChange={field.onChange}
                  />
                )}
              />
              {errors.confirmPassword?.message ? (
                <FieldError id="reset-confirm-password-error">
                  {errors.confirmPassword.message}
                </FieldError>
              ) : null}
            </Field>
          </FieldGroup>

          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting}
            className="auth-pressable h-11 w-full font-medium"
          >
            {isSubmitting ? <Spinner data-icon="inline-start" /> : null}
            {isSubmitting ? 'Đang cập nhật mật khẩu…' : 'Cập nhật mật khẩu'}
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}
