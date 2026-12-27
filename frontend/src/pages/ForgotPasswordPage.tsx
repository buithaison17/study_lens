import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeftIcon, CheckCircle2Icon } from 'lucide-react'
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
import { validateEmail } from '@/lib/authValidation'
import { authService } from '@/services/authService'

export function ForgotPasswordPage() {
  const errorSummaryRef = useRef<HTMLDivElement>(null)
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState<string | undefined>(undefined)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSent, setIsSent] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const error = validateEmail(email)
    setEmailError(error)

    if (error) {
      requestAnimationFrame(() => errorSummaryRef.current?.focus())
      return
    }

    setIsSubmitting(true)
    try {
      await authService.requestPasswordReset(email)
      setIsSent(true)
    } finally {
      setIsSubmitting(false)
    }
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
      {isSent ? (
        <div className="auth-alert-enter flex flex-col gap-5">
          <Alert className="border-primary/30 bg-secondary text-secondary-foreground">
            <CheckCircle2Icon aria-hidden="true" />
            <AlertTitle>Đã gửi hướng dẫn đặt lại mật khẩu</AlertTitle>
            <AlertDescription className="text-secondary-foreground/90">
              Nếu địa chỉ <span className="font-medium">{email.trim()}</span> tồn tại
              trong hệ thống, bạn sẽ nhận được liên kết đặt lại mật khẩu trong ít phút.
              Hãy kiểm tra cả hộp thư rác nếu chưa thấy.
            </AlertDescription>
          </Alert>

          <Button
            type="button"
            variant="outline"
            size="lg"
            className="auth-pressable h-11 w-full bg-card"
            onClick={() => {
              setIsSent(false)
              setEmailError(undefined)
            }}
          >
            Gửi lại với email khác
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
          <FormErrorSummary
            ref={errorSummaryRef}
            items={
              emailError
                ? [{ fieldId: 'forgot-email', message: emailError }]
                : []
            }
          />

          <FieldGroup>
            <Field data-invalid={Boolean(emailError) || undefined}>
              <FieldLabel htmlFor="forgot-email">Email tài khoản</FieldLabel>
              <Input
                id="forgot-email"
                name="email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                placeholder="banhoc@truong.edu.vn…"
                value={email}
                disabled={isSubmitting}
                aria-invalid={Boolean(emailError) || undefined}
                aria-describedby={emailError ? 'forgot-email-error' : undefined}
                className="h-11 bg-card px-3 text-base sm:text-sm"
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (emailError) setEmailError(undefined)
                }}
              />
              {emailError ? (
                <FieldError id="forgot-email-error">{emailError}</FieldError>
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
