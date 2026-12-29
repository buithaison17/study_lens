import { useState } from 'react'
import { Link } from 'react-router-dom'
import { cn } from 'cn'
import {
  CalendarIcon,
  GlobeIcon,
  ListChecksIcon,
  LockIcon,
  RouteIcon,
  Trash2Icon,
} from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import {
  formatExamDate,
  getDaysUntilExam,
  type StudySubject,
} from '@/services/studyService'

interface SubjectCardProps {
  subject: StudySubject
  onDelete: (subjectId: string) => void
}

export function SubjectCard({ subject, onDelete }: SubjectCardProps) {
  const [confirmOpen, setConfirmOpen] = useState(false)

  const totalStages = subject.stages.length
  const completedStages = subject.stages.filter((s) => s.completed).length
  const percent =
    totalStages > 0 ? Math.round((completedStages / totalStages) * 100) : 0

  const daysUntil = getDaysUntilExam(subject.examDate)
  const formattedExam = formatExamDate(subject.examDate)

  const examBadgeLabel =
    daysUntil === null
      ? null
      : daysUntil < 0
        ? `Đã qua (${formattedExam})`
        : daysUntil === 0
          ? 'Thi hôm nay'
          : `Còn ${daysUntil} ngày`

  const examBadgeClass =
    daysUntil !== null && daysUntil >= 0 && daysUntil <= 7
      ? 'bg-pillar-essay-bg text-pillar-essay-fg hover:bg-pillar-essay-bg'
      : 'bg-pillar-roadmap-bg text-pillar-roadmap-fg hover:bg-pillar-roadmap-bg'

  return (
    <>
      <article className="bento-tile-hover flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-col gap-2.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="min-w-0 truncate text-base font-semibold text-foreground">
              {subject.name}
            </h3>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Xóa môn ${subject.name}`}
              className="shrink-0 text-muted-foreground hover:text-destructive"
              onClick={() => setConfirmOpen(true)}
            >
              <Trash2Icon aria-hidden="true" />
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {subject.categoryName ? (
              <Badge variant="secondary" className="text-xs font-medium">
                {subject.categoryName}
              </Badge>
            ) : null}
            <Badge
              variant="outline"
              className={cn(
                'gap-1 text-xs font-medium',
                subject.isPublic
                  ? 'border-primary/30 bg-pillar-roadmap-bg/40 text-pillar-roadmap-fg'
                  : 'text-muted-foreground',
              )}
            >
              {subject.isPublic ? (
                <GlobeIcon className="size-3" aria-hidden="true" />
              ) : (
                <LockIcon className="size-3" aria-hidden="true" />
              )}
              {subject.isPublic ? 'Công khai' : 'Riêng tư'}
            </Badge>
          </div>

          {subject.goalNote ? (
            <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
              {subject.goalNote}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            {examBadgeLabel ? (
              <Badge className={cn('tabular-nums', examBadgeClass)}>
                <CalendarIcon className="mr-1 size-3" aria-hidden="true" />
                {examBadgeLabel}
              </Badge>
            ) : null}
            <span className="text-xs text-muted-foreground tabular-nums">
              {subject.quizSessions} Quiz, {subject.essaySessions} Tự luận
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Tiến độ lộ trình</span>
              <span className="font-semibold text-foreground tabular-nums">
                {completedStages}/{totalStages} chặng ({percent}%)
              </span>
            </div>
            <Progress
              value={percent}
              aria-label={`Tiến độ môn ${subject.name}`}
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Link
              to={`/courses/${encodeURIComponent(subject.id)}`}
              className={cn(
                buttonVariants({ variant: 'default', size: 'sm' }),
                'auth-pressable flex-1 font-medium',
              )}
            >
              <RouteIcon data-icon="inline-start" aria-hidden="true" />
              Vào khóa học
            </Link>
            <Link
              to={`/courses/${encodeURIComponent(subject.id)}?tab=quiz`}
              className={cn(
                buttonVariants({ variant: 'outline', size: 'sm' }),
                'auth-pressable bg-card font-medium',
              )}
            >
              <ListChecksIcon data-icon="inline-start" aria-hidden="true" />
              Quiz
            </Link>
          </div>
        </div>
      </article>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Xóa môn học &ldquo;{subject.name}&rdquo;?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Toàn bộ chặng lộ trình, tài liệu đã tải lên và tiến độ của môn này sẽ
              bị xóa vĩnh viễn. Hành động này không thể hoàn tác.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                onDelete(subject.id)
                setConfirmOpen(false)
              }}
            >
              Xóa môn học
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
