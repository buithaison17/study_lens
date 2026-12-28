import { Link } from 'react-router-dom'
import { cn } from 'cn'
import {
  CheckIcon,
  FlameIcon,
  ListChecksIcon,
  PenLineIcon,
  PlusIcon,
  RouteIcon,
  UsersIcon,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  formatLearnersCount,
  type CommunityCourse,
} from '@/services/libraryService'

interface LibraryCourseCardProps {
  course: CommunityCourse
  saved: boolean
  showHotBadge?: boolean
  className?: string
  onSave: (course: CommunityCourse) => void
}

const CATEGORY_BADGE_STYLES: Record<string, string> = {
  'Kinh tế': 'bg-pillar-roadmap-bg text-pillar-roadmap-fg hover:bg-pillar-roadmap-bg',
  CNTT: 'bg-pillar-quiz-bg text-pillar-quiz-fg hover:bg-pillar-quiz-bg',
  'Toán đại cương': 'bg-bento-focus-bg text-bento-focus-fg hover:bg-bento-focus-bg',
  'Pháp luật': 'bg-pillar-essay-bg text-pillar-essay-fg hover:bg-pillar-essay-bg',
  'Ngoại ngữ': 'bg-bento-library-bg text-bento-library-fg hover:bg-bento-library-bg',
  Marketing: 'bg-pillar-essay-bg text-pillar-essay-fg hover:bg-pillar-essay-bg',
  'Tài chính – Kế toán': 'bg-pillar-roadmap-bg text-pillar-roadmap-fg hover:bg-pillar-roadmap-bg',
  'Kỹ thuật': 'bg-bento-focus-bg text-bento-focus-fg hover:bg-bento-focus-bg',
  'Y dược': 'bg-pillar-quiz-bg text-pillar-quiz-fg hover:bg-pillar-quiz-bg',
  Khác: 'bg-secondary text-secondary-foreground hover:bg-secondary',
}

function getAuthorInitials(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function LibraryCourseCard({
  course,
  saved,
  showHotBadge = false,
  className,
  onSave,
}: LibraryCourseCardProps) {
  return (
    <article
      className={cn(
        'bento-tile-hover flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5',
        className,
      )}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              className={
                CATEGORY_BADGE_STYLES[course.category] ??
                'bg-secondary text-secondary-foreground hover:bg-secondary'
              }
            >
              {course.category}
            </Badge>
            {showHotBadge ? (
              <Badge className="bg-bento-streak-bg text-pillar-essay-fg hover:bg-bento-streak-bg">
                <FlameIcon className="mr-1 size-3" aria-hidden="true" />
                Đang hot
              </Badge>
            ) : null}
          </div>

          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground tabular-nums">
            <UsersIcon className="size-3.5" aria-hidden="true" />
            {formatLearnersCount(course.learnersCount)}
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <h3 className="line-clamp-2 text-base font-semibold leading-snug text-foreground">
            {course.name}
          </h3>
          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {course.summary}
          </p>
        </div>

        <div className="flex items-center gap-2 pt-0.5">
          <span
            className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-foreground"
            aria-hidden="true"
          >
            {getAuthorInitials(course.authorName)}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            Chia sẻ bởi{' '}
            <span className="font-medium text-foreground">
              {course.authorName}
            </span>
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 rounded-xl bg-muted/60 px-3 py-2 text-xs text-muted-foreground tabular-nums">
          <span className="inline-flex items-center gap-1 font-medium text-foreground">
            <RouteIcon className="size-3.5 text-pillar-roadmap-fg" aria-hidden="true" />
            {course.stages.length} chặng
          </span>
          <span className="inline-flex items-center gap-1">
            <ListChecksIcon className="size-3.5 text-pillar-quiz-fg" aria-hidden="true" />
            {course.quizCount} Quiz
          </span>
          <span className="inline-flex items-center gap-1">
            <PenLineIcon className="size-3.5 text-pillar-essay-fg" aria-hidden="true" />
            {course.essayCount} Tự luận
          </span>
        </div>

        {saved ? (
          <Link
            to="/"
            className={cn(
              buttonVariants({ variant: 'secondary', size: 'sm' }),
              'w-full font-medium',
            )}
          >
            <CheckIcon data-icon="inline-start" aria-hidden="true" />
            Đã lưu — Mở Dashboard
          </Link>
        ) : (
          <Button
            type="button"
            size="sm"
            className="auth-pressable w-full font-medium"
            onClick={() => onSave(course)}
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Lưu về học
          </Button>
        )}
      </div>
    </article>
  )
}
