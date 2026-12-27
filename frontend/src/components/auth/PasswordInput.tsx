import { useState } from 'react'
import { EyeIcon, EyeOffIcon } from 'lucide-react'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'

interface PasswordInputProps {
  id: string
  name: string
  value: string
  autoComplete: 'current-password' | 'new-password'
  placeholder?: string
  invalid?: boolean
  disabled?: boolean
  describedBy?: string
  onChange: (value: string) => void
}

export function PasswordInput({
  id,
  name,
  value,
  autoComplete,
  placeholder = 'Nhập mật khẩu…',
  invalid = false,
  disabled = false,
  describedBy,
  onChange,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false)

  return (
    <InputGroup className="h-11 bg-card" data-disabled={disabled || undefined}>
      <InputGroupInput
        id={id}
        name={name}
        type={visible ? 'text' : 'password'}
        value={value}
        autoComplete={autoComplete}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className="h-full px-3 text-base sm:text-sm"
        onChange={(e) => onChange(e.target.value)}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          type="button"
          size="icon-sm"
          variant="ghost"
          disabled={disabled}
          aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          aria-pressed={visible}
          onClick={() => setVisible((prev) => !prev)}
        >
          {visible ? (
            <EyeOffIcon aria-hidden="true" />
          ) : (
            <EyeIcon aria-hidden="true" />
          )}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}
