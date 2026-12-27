import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from 'cn'
import { ListChecksIcon, PenLineIcon, RouteIcon } from 'lucide-react'
import { StudyLensLogo } from '@/components/auth/StudyLensLogo'

interface AuthLayoutProps {
  title: string
  description: string
  children: ReactNode
  footer: ReactNode
}

const STUDY_PILLARS = [
  {
    label: 'Lộ trình cụ thể',
    icon: RouteIcon,
    className: 'bg-pillar-roadmap-bg text-pillar-roadmap-fg',
  },
  {
    label: 'Quiz ôn nhanh',
    icon: ListChecksIcon,
    className: 'bg-pillar-quiz-bg text-pillar-quiz-fg',
  },
  {
    label: 'Bài tập tự luận',
    icon: PenLineIcon,
    className: 'bg-pillar-essay-bg text-pillar-essay-fg',
  },
] as const

export function AuthLayout({
  title,
  description,
  children,
  footer,
}: AuthLayoutProps) {
  return (
    <div className="auth-canvas flex min-h-dvh flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
      <a
        href="#auth-main-form"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Chuyển tới biểu mẫu chính
      </a>

      <main
        id="auth-main-form"
        className="flex w-full max-w-[440px] flex-col items-center gap-6"
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <Link
            to="/"
            className="rounded-xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            aria-label="Trang chủ StudyLens"
          >
            <StudyLensLogo />
          </Link>

          <ul
            aria-label="Phương pháp học trên StudyLens"
            className="flex flex-wrap items-center justify-center gap-2"
          >
            {STUDY_PILLARS.map((pillar) => {
              const Icon = pillar.icon
              return (
                <li
                  key={pillar.label}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium',
                    pillar.className,
                  )}
                >
                  <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>{pillar.label}</span>
                </li>
              )
            })}
          </ul>
        </div>

        <section className="auth-view-enter auth-card-elevation w-full rounded-2xl bg-card p-6 sm:p-8">
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-1.5 text-center">
              <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-[2rem]">
                {title}
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {description}
              </p>
            </div>

            {children}

            <div className="pt-1 text-center text-sm text-muted-foreground">
              {footer}
            </div>
          </div>
        </section>

        <footer className="text-center text-xs text-muted-foreground">
          Hỗ trợ trình quản lý mật khẩu và đăng nhập nhanh bằng Google.
        </footer>
      </main>
    </div>
  )
}
