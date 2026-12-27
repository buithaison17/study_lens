import { cn } from 'cn'

interface StudyLensLogoProps {
  className?: string
  showWordmark?: boolean
}

export function StudyLensLogo({
  className,
  showWordmark = true,
}: StudyLensLogoProps) {
  return (
    <div className={cn('inline-flex items-center gap-2.5', className)}>
      <span
        className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary via-primary to-pillar-quiz-fg text-primary-foreground shadow-sm"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-5"
        >
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16l4 4" />
          <path d="M8.5 11.2 10.2 13l3.3-3.5" />
        </svg>
      </span>
      {showWordmark ? (
        <span
          translate="no"
          className="text-xl font-bold tracking-tight text-foreground"
        >
          StudyLens
        </span>
      ) : null}
    </div>
  )
}
