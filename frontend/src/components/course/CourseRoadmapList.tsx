import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { cn } from 'cn'
import {
  BookOpenIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClockIcon,
  ListChecksIcon,
  PenLineIcon,
  PlusIcon,
  SparklesIcon,
  Trash2Icon,
  UploadCloudIcon,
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
import { InlineRichText } from '@/components/course/RichText'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  getStageLessons,
  type LessonMastery,
  type StudyStage,
} from '@/services/studyService'

interface CourseRoadmapListProps {
  courseId: string
  stages: StudyStage[]
  hasDocuments: boolean
  onOpenDocuments: () => void
  onToggleStage: (stageId: string) => void
  onUpdateStageNote: (stageId: string, note: string) => void
  onDeleteStage: (stageId: string) => void
  onAddStage: (title: string) => void
  onStartQuizForStage: (stageTitle: string) => void
  onStartEssayForStage: (stageTitle: string) => void
  onAskAiForStage: (stageTitle: string) => void
}

const MASTERY_META: Record<
  LessonMastery,
  { label: string; className: string } | null
> = {
  unrated: null,
  weak: {
    label: 'Chưa hiểu',
    className: 'bg-destructive/10 text-destructive hover:bg-destructive/10',
  },
  okay: {
    label: 'Tạm ổn',
    className:
      'bg-pillar-essay-bg text-pillar-essay-fg hover:bg-pillar-essay-bg',
  },
  mastered: {
    label: 'Đã nắm chắc',
    className:
      'bg-pillar-roadmap-bg text-pillar-roadmap-fg hover:bg-pillar-roadmap-bg',
  },
}

export function CourseRoadmapList({
  courseId,
  stages,
  hasDocuments,
  onOpenDocuments,
  onToggleStage,
  onUpdateStageNote,
  onDeleteStage,
  onAddStage,
  onStartQuizForStage,
  onStartEssayForStage,
  onAskAiForStage,
}: CourseRoadmapListProps) {
  const [newStageTitle, setNewStageTitle] = useState('')
  const [expandedStageId, setExpandedStageId] = useState<string | null>(
    () => stages.find((s) => !s.completed)?.id ?? stages[0]?.id ?? null,
  )
  const [pendingDeleteStage, setPendingDeleteStage] =
    useState<StudyStage | null>(null)

  function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!newStageTitle.trim()) return
    onAddStage(newStageTitle.trim())
    setNewStageTitle('')
  }

  return (
    <>
      <section
        aria-label="Lộ trình học tập 2 cấp của khóa học"
        className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-xl font-semibold text-foreground">
              Lộ trình học tập chi tiết
            </h2>
            <p className="text-xs text-muted-foreground">
              Mở từng chặng để xem các bài học con, chọn bài cần đọc sâu toàn màn hình
              hoặc ưu tiên ôn lại các bài đang đánh dấu “Chưa hiểu”.
            </p>
          </div>
          <span className="text-xs font-semibold text-primary tabular-nums">
            {stages.filter((s) => s.completed).length}/{stages.length} chặng hoàn thành
          </span>
        </div>

        {stages.length === 0 ? (
          <Empty className="rounded-xl border border-dashed border-border bg-muted/25 px-6 py-10">
            <EmptyHeader>
              <EmptyMedia
                variant="icon"
                className="size-11 rounded-2xl bg-pillar-roadmap-bg text-pillar-roadmap-fg [&_svg:not([class*='size-'])]:size-5"
              >
                <UploadCloudIcon aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle className="text-lg font-semibold text-foreground">
                {hasDocuments
                  ? 'Đã có tài liệu — sẵn sàng tạo lộ trình AI'
                  : 'Chưa có lộ trình học'}
              </EmptyTitle>
              <EmptyDescription>
                {hasDocuments
                  ? 'Mở hộp thoại tài liệu và bấm “AI tạo mới lộ trình” để hệ thống chia chặng học và bài học chi tiết 2 cấp cho bạn.'
                  : 'Tải tài liệu môn học (PDF, DOCX, PPTX, TXT, MD) lên trước — AI sẽ đọc nội dung và tạo lộ trình ôn tập chi tiết cho khóa học này.'}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent className="pt-1">
              <Button
                type="button"
                className="auth-pressable font-medium"
                onClick={onOpenDocuments}
              >
                {hasDocuments ? (
                  <SparklesIcon data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <UploadCloudIcon data-icon="inline-start" aria-hidden="true" />
                )}
                {hasDocuments
                  ? 'Mở tài liệu & tạo lộ trình AI'
                  : 'Tải tài liệu lên để tạo lộ trình'}
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <ol className="flex flex-col gap-3">
            {stages.map((stage, index) => {
              const isExpanded = expandedStageId === stage.id
              const checkboxId = `course-stage-${stage.id}`
              const lessons = getStageLessons(stage)
              const weakCount = lessons.filter((l) => l.mastery === 'weak').length
              const minutes = stage.estimatedMinutes ?? 45
              const summary =
                stage.summary ??
                `Nắm vững khái niệm cốt lõi, điều kiện áp dụng và dạng câu hỏi trọng tâm của chặng “${stage.title}”.`

              return (
                <li
                  key={stage.id}
                  className={cn(
                    'rounded-xl border transition-colors',
                    isExpanded
                      ? 'border-primary/40 bg-background/80'
                      : 'border-border bg-background/40',
                  )}
                >
                  {/* Stage Header Row */}
                  <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <Checkbox
                        id={checkboxId}
                        checked={stage.completed}
                        aria-label={`Đánh dấu hoàn thành chặng ${stage.title}`}
                        className="mt-1"
                        onCheckedChange={() => onToggleStage(stage.id)}
                      />

                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedStageId((prev) =>
                            prev === stage.id ? null : stage.id,
                          )
                        }
                        className="flex min-w-0 flex-1 items-start justify-between gap-3 text-left focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        <div className="flex min-w-0 flex-col gap-1">
                          <span
                            className={cn(
                              'text-sm leading-snug',
                              stage.completed
                                ? 'text-muted-foreground line-through'
                                : 'font-semibold text-foreground',
                            )}
                          >
                            <span className="mr-1.5 text-xs font-bold text-primary tabular-nums">
                              {String(index + 1).padStart(2, '0')}.
                            </span>
                            <InlineRichText text={stage.title} />
                          </span>

                          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <ClockIcon className="size-3" aria-hidden="true" />
                              ~{minutes} phút
                            </span>
                            <span>{lessons.length} bài học con</span>
                            {weakCount > 0 ? (
                              <Badge className="bg-destructive/10 text-destructive hover:bg-destructive/10">
                                {weakCount} bài cần ôn lại
                              </Badge>
                            ) : null}
                            {stage.completed ? (
                              <Badge className="bg-pillar-roadmap-bg text-pillar-roadmap-fg hover:bg-pillar-roadmap-bg">
                                Đã hoàn thành
                              </Badge>
                            ) : null}
                          </div>
                        </div>

                        <ChevronDownIcon
                          className={cn(
                            'mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-150',
                            isExpanded && 'rotate-180 text-primary',
                          )}
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    <Link
                      to={`/courses/${encodeURIComponent(courseId)}/stage/${encodeURIComponent(stage.id)}`}
                      className={cn(
                        buttonVariants({ variant: 'default', size: 'sm' }),
                        'auth-pressable shrink-0 font-medium',
                      )}
                    >
                      <BookOpenIcon data-icon="inline-start" aria-hidden="true" />
                      Học chặng này
                    </Link>
                  </div>

                  {/* Expanded 2nd-level Sub-lessons + Note */}
                  {isExpanded ? (
                    <div className="flex flex-col gap-4 border-t border-border px-4 py-4 sm:px-5">
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        <InlineRichText text={summary} />
                      </p>

                      <div className="flex flex-col gap-2">
                        <span className="text-xs font-semibold text-foreground">
                          Các bài học trong chặng (bấm để mở bài học toàn màn hình)
                        </span>
                        <ul className="flex flex-col gap-2">
                          {lessons.map((lesson, lIdx) => {
                            const masteryBadge = MASTERY_META[lesson.mastery]
                            return (
                              <li key={lesson.id}>
                                <Link
                                  to={`/courses/${encodeURIComponent(courseId)}/stage/${encodeURIComponent(stage.id)}?lesson=${encodeURIComponent(lesson.id)}`}
                                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm transition-colors hover:border-primary/40 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                                >
                                  <div className="flex min-w-0 flex-1 items-baseline gap-2">
                                    <span className="shrink-0 text-xs font-semibold text-primary tabular-nums">
                                      {index + 1}.{lIdx + 1}
                                    </span>
                                    <span className="truncate font-medium text-foreground">
                                      <InlineRichText text={lesson.title} />
                                    </span>
                                  </div>

                                  <div className="flex shrink-0 items-center gap-2">
                                    {masteryBadge ? (
                                      <Badge className={masteryBadge.className}>
                                        {masteryBadge.label}
                                      </Badge>
                                    ) : null}
                                    <span className="hidden text-xs text-muted-foreground tabular-nums sm:inline">
                                      {lesson.estimatedMinutes} phút
                                    </span>
                                    <ChevronRightIcon
                                      className="size-4 text-muted-foreground"
                                      aria-hidden="true"
                                    />
                                  </div>
                                </Link>
                              </li>
                            )
                          })}
                        </ul>
                      </div>

                      {/* Personal note for this stage */}
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor={`stage-note-${stage.id}`}
                          className="text-xs font-semibold text-foreground"
                        >
                          Ghi chú cá nhân cho chặng
                        </label>
                        <Textarea
                          id={`stage-note-${stage.id}`}
                          rows={2}
                          value={stage.personalNote ?? ''}
                          placeholder="Ghi nhanh công thức, ví dụ dễ nhớ hoặc phần bạn hay nhầm…"
                          className="bg-card text-xs"
                          onChange={(e) =>
                            onUpdateStageNote(stage.id, e.target.value)
                          }
                        />
                      </div>

                      {/* Actions bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            size="xs"
                            variant="secondary"
                            className="bg-pillar-quiz-bg text-pillar-quiz-fg hover:bg-pillar-quiz-bg/80"
                            onClick={() => onStartQuizForStage(stage.title)}
                          >
                            <ListChecksIcon data-icon="inline-start" aria-hidden="true" />
                            Tạo Quiz chặng này
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="secondary"
                            className="bg-pillar-essay-bg text-pillar-essay-fg hover:bg-pillar-essay-bg/80"
                            onClick={() => onStartEssayForStage(stage.title)}
                          >
                            <PenLineIcon data-icon="inline-start" aria-hidden="true" />
                            Tạo Tự luận chặng này
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            className="text-bento-library-fg hover:bg-bento-library-bg"
                            onClick={() => onAskAiForStage(stage.title)}
                          >
                            <SparklesIcon data-icon="inline-start" aria-hidden="true" />
                            Hỏi AI về chặng này
                          </Button>
                        </div>

                        {stages.length > 1 ? (
                          <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            aria-label={`Xóa chặng ${stage.title}`}
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => setPendingDeleteStage(stage)}
                          >
                            <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                            Xóa chặng
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ol>
        )}

        {stages.length > 0 ? (
          <form onSubmit={handleAdd} className="flex flex-col gap-2 pt-1 sm:flex-row">
            <Input
              aria-label="Thêm chặng lộ trình thủ công"
              value={newStageTitle}
              placeholder="Thêm chặng học mới thủ công…"
              className="h-10 flex-1 bg-background px-3"
              onChange={(e) => setNewStageTitle(e.target.value)}
            />
            <Button
              type="submit"
              variant="outline"
              className="auth-pressable h-10 bg-card font-medium"
            >
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              Thêm chặng
            </Button>
          </form>
        ) : null}
      </section>

      <AlertDialog
        open={Boolean(pendingDeleteStage)}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteStage(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Xóa chặng &ldquo;{pendingDeleteStage?.title}&rdquo;?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Toàn bộ bài học con và ghi chú cá nhân của chặng này sẽ bị xóa khỏi lộ
              trình khóa học.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (pendingDeleteStage) {
                  onDeleteStage(pendingDeleteStage.id)
                  setPendingDeleteStage(null)
                }
              }}
            >
              Xóa chặng
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
