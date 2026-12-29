import { Link } from 'react-router-dom'
import { cn } from 'cn'
import { CheckCircle2Icon } from 'lucide-react'
import { InlineRichText } from '@/components/course/RichText'
import {
  cleanLessonTitle,
  cleanStageTitle,
  getStageLessons,
  type LessonMastery,
  type StudyStage,
} from '@/services/studyService'

interface LessonCurriculumSidebarProps {
  courseId: string
  stages: StudyStage[]
  activeStageId: string
  activeLessonId: string
  onSelect?: () => void
}

const MASTERY_DOT_CLASS: Record<LessonMastery, string> = {
  unrated: 'bg-border',
  weak: 'bg-destructive',
  okay: 'bg-bento-streak-accent',
  mastered: 'bg-primary',
}

const MASTERY_LABEL: Record<LessonMastery, string> = {
  unrated: 'Chưa đánh giá',
  weak: 'Chưa hiểu',
  okay: 'Tạm ổn',
  mastered: 'Đã nắm chắc',
}

export function LessonCurriculumSidebar({
  courseId,
  stages,
  activeStageId,
  activeLessonId,
  onSelect,
}: LessonCurriculumSidebarProps) {
  return (
    <nav
      aria-label="Mục lục chặng và bài học"
      className="flex flex-col gap-5 p-4"
    >
      <div className="flex flex-col gap-1 px-1">
        <span className="text-xs font-semibold text-foreground">
          Mục lục khóa học
        </span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-destructive" aria-hidden="true" />
            Chưa hiểu
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-bento-streak-accent" aria-hidden="true" />
            Tạm ổn
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
            Nắm chắc
          </span>
        </div>
      </div>

      <ol className="flex flex-col gap-4">
        {stages.map((stage, sIdx) => {
          const lessons = getStageLessons(stage)
          return (
            <li key={stage.id} className="flex flex-col gap-1.5">
              <div className="flex items-start justify-between gap-2 px-2">
                <span className="text-xs font-semibold leading-snug text-foreground">
                  <span className="mr-1 text-primary tabular-nums">
                    {String(sIdx + 1).padStart(2, '0')}.
                  </span>
                  <InlineRichText text={cleanStageTitle(stage.title)} />
                </span>
                {stage.completed ? (
                  <CheckCircle2Icon
                    className="mt-0.5 size-3.5 shrink-0 text-primary"
                    aria-label="Chặng đã hoàn thành"
                  />
                ) : null}
              </div>

              <ul className="flex flex-col gap-1">
                {lessons.map((lesson, lIdx) => {
                  const isActive =
                    stage.id === activeStageId && lesson.id === activeLessonId
                  return (
                    <li key={lesson.id}>
                      <Link
                        to={`/courses/${encodeURIComponent(courseId)}/stage/${encodeURIComponent(stage.id)}?lesson=${encodeURIComponent(lesson.id)}`}
                        onClick={onSelect}
                        aria-current={isActive ? 'page' : undefined}
                        className={cn(
                          'flex items-start gap-2 rounded-lg px-2.5 py-2 text-xs leading-snug focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                          isActive
                            ? 'bg-pillar-roadmap-bg font-semibold text-pillar-roadmap-fg'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                        )}
                      >
                        <span
                          title={MASTERY_LABEL[lesson.mastery]}
                          aria-label={MASTERY_LABEL[lesson.mastery]}
                          className={cn(
                            'mt-1 size-2 shrink-0 rounded-full',
                            MASTERY_DOT_CLASS[lesson.mastery],
                          )}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="mr-1 tabular-nums">
                            {sIdx + 1}.{lIdx + 1}
                          </span>
                          <InlineRichText text={cleanLessonTitle(lesson.title)} />
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
