import { CheckIcon, CircleIcon } from 'lucide-react'
import { getPasswordRules } from '@/lib/authValidation'

interface PasswordRulesListProps {
  id: string
  password: string
  ariaLabel?: string
}

export function PasswordRulesList({
  id,
  password,
  ariaLabel = 'Yêu cầu mật khẩu',
}: PasswordRulesListProps) {
  const rules = getPasswordRules(password)

  return (
    <ul
      id={id}
      aria-label={ariaLabel}
      className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1 text-xs"
    >
      {rules.map((rule) => (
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
            <CircleIcon className="size-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{rule.label}</span>
        </li>
      ))}
    </ul>
  )
}
