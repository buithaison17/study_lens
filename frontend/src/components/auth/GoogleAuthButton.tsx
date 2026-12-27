import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'

interface GoogleAuthButtonProps {
  label: string
  isLoading: boolean
  disabled?: boolean
  onClick: () => void
}

function GoogleIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      data-icon="inline-start"
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M21.805 10.023H12v4.14h5.612c-.242 1.335-.98 2.465-2.092 3.224v2.675h3.385c1.98-1.823 3.122-4.51 3.122-7.694 0-.79-.07-1.56-.222-2.345z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.815 0 5.176-.933 6.905-2.538l-3.385-2.675c-.936.628-2.133 1-3.52 1-2.707 0-5-1.827-5.82-4.283H2.68v2.76A10.42 10.42 0 0 0 12 22z"
      />
      <path
        fill="#FBBC05"
        d="M6.18 13.504A6.245 6.245 0 0 1 5.85 12c0-.523.09-1.032.25-1.504v-2.76H2.68A10.42 10.42 0 0 0 1.58 12c0 1.68.402 3.27 1.1 4.664l3.5-3.16z"
      />
      <path
        fill="#EA4335"
        d="M12 6.213c1.53 0 2.905.527 3.987 1.56l2.99-2.99C17.17 3.1 14.81 2 12 2 7.93 2 4.41 4.336 2.68 7.736l3.5 2.76C7 8.04 9.293 6.213 12 6.213z"
      />
    </svg>
  )
}

export function GoogleAuthButton({
  label,
  isLoading,
  disabled,
  onClick,
}: GoogleAuthButtonProps) {
  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      className="auth-pressable h-11 w-full bg-card font-medium text-foreground"
      disabled={disabled || isLoading}
      onClick={onClick}
    >
      {isLoading ? <Spinner data-icon="inline-start" /> : <GoogleIcon />}
      {isLoading ? 'Đang kết nối Google…' : label}
    </Button>
  )
}
