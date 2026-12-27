import { forwardRef } from 'react'
import { AlertCircleIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'

export interface ErrorSummaryItem {
  fieldId: string
  message: string
}

interface FormErrorSummaryProps {
  title?: string
  items: ErrorSummaryItem[]
}

export const FormErrorSummary = forwardRef<HTMLDivElement, FormErrorSummaryProps>(
  function FormErrorSummary(
    { title = 'Vui lòng kiểm tra lại thông tin bên dưới', items },
    ref,
  ) {
    if (items.length === 0) return null

    return (
      <div
        ref={ref}
        tabIndex={-1}
        className="auth-alert-enter rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-destructive/30"
      >
        <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
          <AlertCircleIcon aria-hidden="true" />
          <AlertTitle>{title}</AlertTitle>
          <AlertDescription>
            <ul className="mt-1 flex flex-col gap-1">
              {items.map((item) => (
                <li key={item.fieldId}>
                  <a
                    href={`#${item.fieldId}`}
                    className="underline underline-offset-4 hover:text-destructive"
                  >
                    {item.message}
                  </a>
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      </div>
    )
  },
)
