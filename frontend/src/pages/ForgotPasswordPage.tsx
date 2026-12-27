import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircleIcon, ArrowLeftIcon, CheckCircle2Icon } from 'lucide-react'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { FormErrorSummary } from '@/components/auth/FormErrorSummary'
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
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from '@/lib/authValidation'
import { authService, AuthServiceError } from '@/services/authService'

export function ForgotPasswordPage() {
  const errorSummaryRef = useRef<HTMLDivElement>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [sentEmail, setSentEmail] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  })

  async function onValid({ email }: ForgotPasswordFormValues) {
    setServerError(null)
    try {
      await authService.requestPasswordReset(email)
      setSentEmail(email)
    } catch (err) {
      setServerError(
        err instanceof AuthServiceError
          ? err.message
          : 'Không thể gửi yêu cầu lúc này. Vui lòng thử lại sau.',
      )
    }
  }

  function onInvalid() {
    requestAnimationFrame(() => errorSummaryRef.current?.focus())
  }

  return (
    <AuthLayout
      title="Đặt lại mật khẩu"
      description="Nhập email bạn đã dùng cho StudyLens để nhận liên kết tạo mật khẩu mới."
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
      {sentEmail ? (
        <div className="auth-alert-enter flex flex-col gap-5">
          <Alert className="border-primary/30 bg-secondary text-secondary-foreground">
            <CheckCircle2Icon aria-hidden="true" />
            <AlertTitle>Đã gửi hướng dẫn đặt lại mật khẩu</AlertTitle>
            <AlertDescription className="text-secondary-foreground/90">
              Nếu địa chỉ <span className="font-medium">{sentEmail}</span> tồn
              tại trong hệ thống, bạn sẽ nhận được liên kết đặt lại mật khẩu
              trong ít phút. Hãy kiểm tra cả hộp thư rác nếu chưa thấy.
            </AlertDescription>
          </Alert>

          <Button
            type="button"
            variant="outline"
            size="lg"
            className="auth-pressable h-11 w-full bg-card"
            onClick={() => {
              setSentEmail(null)
              clearErrors()
            }}
          >
            Gửi lại với email khác
          </Button>
        </div>
      ) : (
        <form
          onSubmit={(event) => void handleSubmit(onValid, onInvalid)(event)}
          noValidate
          className="flex flex-col gap-5"
        >
          <FormErrorSummary
            ref={errorSummaryRef}
            items={
              errors.email?.message
                ? [{ fieldId: 'forgot-email', message: errors.email.message }]
                : []
            }
          />

          {serverError ? (
            <div className="auth-alert-enter">
              <Alert
                variant="destructive"
                className="border-destructive/40 bg-destructive/5"
              >
                <AlertCircleIcon aria-hidden="true" />
                <AlertTitle>Chưa thể gửi yêu cầu</AlertTitle>
                <AlertDescription>{serverError}</AlertDescription>
              </Alert>
            </div>
          ) : null}

          <FieldGroup>
            <Field data-invalid={Boolean(errors.email) || undefined}>
              <FieldLabel htmlFor="forgot-email">Email tài khoản</FieldLabel>
              <Input
                id="forgot-email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                placeholder="banhoc@truong.edu.vn…"
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.email) || undefined}
                aria-describedby={
                  errors.email ? 'forgot-email-error' : undefined
                }
                className="h-11 bg-card px-3 text-base sm:text-sm"
                {...register('email')}
              />
              {errors.email?.message ? (
                <FieldError id="forgot-email-error">
                  {errors.email.message}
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
            {isSubmitting ? 'Đang gửi yêu cầu…' : 'Gửi liên kết đặt lại'}
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}
