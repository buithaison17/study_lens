import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { cn } from 'cn'
import { toast } from 'sonner'
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  ClockIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  RefreshCwIcon,
  SparklesIcon,
} from 'lucide-react'
import { AiTutorSheet } from '@/components/course/AiTutorSheet'
import { LessonContentBody } from '@/components/course/LessonContentBody'
import { LessonCurriculumSidebar } from '@/components/course/LessonCurriculumSidebar'
import { InlineRichText } from '@/components/course/RichText'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty'
import { Separator } from '@/components/ui/separator'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { ApiClientError } from '@/lib/apiClient'
import { courseAiService } from '@/services/courseAiService'
import {
  cleanLessonTitle,
  cleanStageTitle,
  getStageLessons,
  studyService,
  type LessonMastery,
  type StudySubject,
} from '@/services/studyService'

const MASTERY_OPTIONS: {
  value: Exclude<LessonMastery, 'unrated'>
  label: string
  activeClass: string
}[] = [
  {
    value: 'weak',
    label: 'Chưa hiểu',
    activeClass: 'border-destructive bg-destructive/10 text-destructive',
  },
  {
    value: 'okay',
    label: 'Tạm ổn',
    activeClass:
      'border-bento-streak-accent bg-pillar-essay-bg text-pillar-essay-fg',
  },
  {
    value: 'mastered',
    label: 'Đã nắm chắc',
    activeClass:
      'border-primary bg-pillar-roadmap-bg text-pillar-roadmap-fg',
  },
]

function mergeUpdatedLesson(
  prev: StudySubject | null,
  updated: StudySubject,
  stageId: string,
  lessonId: string,
): StudySubject {
  if (!prev || prev.id !== updated.id) return updated
  const updatedLesson = updated.stages
    .find((s) => s.id === stageId)
    ?.lessons?.find((l) => l.id === lessonId)
  if (!updatedLesson) return updated
  return {
    ...prev,
    stages: prev.stages.map((st) =>
      st.id !== stageId
        ? st
        : {
            ...st,
            lessons: (st.lessons ?? []).map((ls) =>
              ls.id === lessonId ? updatedLesson : ls,
            ),
          },
    ),
  }
}

export function StageLessonPage() {
  const { courseId, stageId } = useParams<{
    courseId: string
    stageId: string
  }>()
  const [searchParams] = useSearchParams()

  const [subject, setSubject] = useState<StudySubject | null>(null)
  const [isLoading, setIsLoading] = useState(() => Boolean(courseId))
  const [sidebarVisible, setSidebarVisible] = useState(true)
  const [mobileTocOpen, setMobileTocOpen] = useState(false)
  const [aiSheetOpen, setAiSheetOpen] = useState(false)
  const [aiPrompt, setAiPrompt] = useState<string | null>(null)
  const [manualGeneratingKey, setManualGeneratingKey] = useState<string | null>(
    null,
  )
  const [lessonGenError, setLessonGenError] = useState<{
    key: string
    message: string
  } | null>(null)
  const autoTriggeredKeysRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (!courseId) return
    let active = true
    studyService
      .getCourse(courseId)
      .then((data) => {
        if (active) setSubject(data)
      })
      .catch(() => {
        if (active) setSubject(null)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [courseId])

  const stage = subject?.stages.find((st) => st.id === stageId)
  const requestedLessonId = searchParams.get('lesson')
  const resolvedLessons = stage ? getStageLessons(stage) : []
  const resolvedActiveLesson = stage
    ? (resolvedLessons.find((l) => l.id === requestedLessonId) ??
      resolvedLessons[0])
    : null
  const activeLessonKey =
    subject && stage && resolvedActiveLesson
      ? `${stage.id}:${resolvedActiveLesson.id}`
      : null
  const activeLessonNeedsContent = Boolean(
    resolvedActiveLesson &&
      (!resolvedActiveLesson.sections ||
        resolvedActiveLesson.sections.length === 0),
  )

  useEffect(() => {
    if (
      !subject ||
      !stage ||
      !resolvedActiveLesson ||
      !activeLessonKey ||
      !activeLessonNeedsContent
    ) {
      return
    }
    if (autoTriggeredKeysRef.current.has(activeLessonKey)) {
      return
    }
    autoTriggeredKeysRef.current.add(activeLessonKey)

    const targetCourseId = subject.id
    const targetStageId = stage.id
    const targetLessonId = resolvedActiveLesson.id
    courseAiService
      .generateLessonContent({
        courseId: targetCourseId,
        stageId: targetStageId,
        lessonId: targetLessonId,
        force: false,
      })
      .then((updatedCourse) => {
        setSubject((prev) =>
          mergeUpdatedLesson(prev, updatedCourse, targetStageId, targetLessonId),
        )
        setLessonGenError((prev) =>
          prev?.key === activeLessonKey ? null : prev,
        )
      })
      .catch((error: unknown) => {
        autoTriggeredKeysRef.current.delete(activeLessonKey)
        setLessonGenError({
          key: activeLessonKey,
          message:
            error instanceof ApiClientError
              ? error.message
              : 'AI chưa thể biên soạn nội dung bài học lúc này. Vui lòng thử lại.',
        })
      })
  }, [
    subject,
    stage,
    resolvedActiveLesson,
    activeLessonKey,
    activeLessonNeedsContent,
  ])

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner className="size-4" />
          <span>Đang tải nội dung bài học…</span>
        </div>
      </div>
    )
  }

  if (!subject || !stage) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-6">
        <Empty className="max-w-md rounded-2xl border border-dashed border-border bg-card p-8">
          <EmptyHeader>
            <EmptyTitle className="text-xl font-semibold text-foreground">
              Không tìm thấy bài học này
            </EmptyTitle>
            <EmptyDescription>
              Chặng hoặc khóa học bạn đang tìm có thể đã bị xóa.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link
              to="/"
              className={cn(buttonVariants({ variant: 'default', size: 'sm' }))}
            >
              <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
              Quay lại Dashboard
            </Link>
          </EmptyContent>
        </Empty>
      </div>
    )
  }

  const lessons = resolvedLessons
  const activeLesson = resolvedActiveLesson!
  const currentError =
    lessonGenError && lessonGenError.key === activeLessonKey
      ? lessonGenError.message
      : null
  const isManualGenerating =
    manualGeneratingKey !== null && manualGeneratingKey === activeLessonKey
  const isGeneratingContent =
    isManualGenerating || (activeLessonNeedsContent && !currentError)

  async function handleGenerateLesson(force: boolean) {
    if (!subject || !stage || !activeLessonKey) return
    setManualGeneratingKey(activeLessonKey)
    setLessonGenError(null)
    try {
      const updated = await courseAiService.generateLessonContent({
        courseId: subject.id,
        stageId: stage.id,
        lessonId: activeLesson.id,
        force,
      })
      setSubject(updated)
      if (force) {
        toast.success('AI đã biên soạn lại nội dung chi tiết cho bài học.')
      }
    } catch (error) {
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'AI chưa thể biên soạn nội dung bài học lúc này. Vui lòng thử lại.'
      if (activeLessonNeedsContent) {
        setLessonGenError({ key: activeLessonKey, message: msg })
      } else {
        toast.error(msg)
      }
    } finally {
      setManualGeneratingKey((prev) => (prev === activeLessonKey ? null : prev))
    }
  }

  // Build flat sequence across all stages for Previous / Next lesson navigation
  const flatLessons = subject.stages.flatMap((st) =>
    getStageLessons(st).map((ls) => ({ stageId: st.id, lessonId: ls.id, title: ls.title })),
  )
  const currentFlatIndex = flatLessons.findIndex(
    (item) => item.stageId === stage.id && item.lessonId === activeLesson.id,
  )
  const prevItem = currentFlatIndex > 0 ? flatLessons[currentFlatIndex - 1] : null
  const nextItem =
    currentFlatIndex >= 0 && currentFlatIndex < flatLessons.length - 1
      ? flatLessons[currentFlatIndex + 1]
      : null

  const stageIndex = subject.stages.findIndex((st) => st.id === stage.id)
  const lessonIndex = lessons.findIndex((ls) => ls.id === activeLesson.id)

  async function handleMasteryChange(mastery: LessonMastery) {
    if (!subject || !stage) return
    try {
      const updated = await studyService.updateLessonMastery(
        subject.id,
        stage.id,
        activeLesson.id,
        mastery,
      )
      setSubject(updated)
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : 'Không thể lưu mức độ hiểu bài.',
      )
    }
  }

  async function handleToggleStageCompleted() {
    if (!subject || !stage) return
    try {
      const updated = await studyService.toggleStage(
        subject.id,
        stage.id,
        !stage.completed,
      )
      setSubject(updated)
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : 'Không thể cập nhật trạng thái chặng.',
      )
    }
  }

  function handleAskAiAboutSection(sectionHeading: string) {
    setAiPrompt(
      `Giải thích dễ hiểu mục “${sectionHeading}” trong bài “${activeLesson.title}” và cho thêm 1 ví dụ ngắn.`,
    )
    setAiSheetOpen(true)
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <a
        href="#lesson-reader-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Chuyển tới nội dung bài học
      </a>

      {/* Compact Top Reading Bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-card/95 px-4 backdrop-blur-sm sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            to={`/courses/${encodeURIComponent(subject.id)}`}
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'sm' }),
              'shrink-0 text-muted-foreground hover:text-foreground',
            )}
          >
            <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
            <span className="hidden sm:inline">Về khóa học</span>
          </Link>

          <Separator orientation="vertical" className="h-5" />

          {/* Desktop toggle TOC */}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="hidden lg:inline-flex"
            aria-label={sidebarVisible ? 'Ẩn mục lục' : 'Hiện mục lục'}
            onClick={() => setSidebarVisible((prev) => !prev)}
          >
            {sidebarVisible ? (
              <PanelLeftCloseIcon aria-hidden="true" />
            ) : (
              <PanelLeftOpenIcon aria-hidden="true" />
            )}
          </Button>

          {/* Mobile open TOC Sheet */}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="lg:hidden"
            aria-label="Mở mục lục bài học"
            onClick={() => setMobileTocOpen(true)}
          >
            <PanelLeftOpenIcon aria-hidden="true" />
          </Button>

          <span className="truncate text-xs font-medium text-muted-foreground sm:text-sm">
            {subject.name}
            <span className="mx-1.5" aria-hidden="true">
              /
            </span>
            <span className="text-foreground tabular-nums">
              Bài {stageIndex + 1}.{lessonIndex + 1}
            </span>
          </span>
        </div>

        <Button
          type="button"
          size="sm"
          className="auth-pressable shrink-0 rounded-full bg-pillar-quiz-fg px-3.5 font-medium text-primary-foreground hover:bg-pillar-quiz-fg/90"
          onClick={() => setAiSheetOpen(true)}
        >
          <SparklesIcon data-icon="inline-start" aria-hidden="true" />
          Hỏi AI
        </Button>
      </header>

      {/* Main Split: Collapsible TOC + Full-Screen Reading Area */}
      <div className="flex flex-1">
        {sidebarVisible ? (
          <aside className="hidden w-72 shrink-0 border-r border-border bg-card/70 lg:block">
            <div className="sticky top-14 h-[calc(100dvh-3.5rem)] overflow-y-auto">
              <LessonCurriculumSidebar
                courseId={subject.id}
                stages={subject.stages}
                activeStageId={stage.id}
                activeLessonId={activeLesson.id}
              />
            </div>
          </aside>
        ) : null}

        <Sheet open={mobileTocOpen} onOpenChange={setMobileTocOpen}>
          <SheetContent
            side="left"
            className="w-80 overflow-y-auto overscroll-contain bg-card p-0"
          >
            <SheetHeader className="sr-only">
              <SheetTitle>Mục lục khóa học {subject.name}</SheetTitle>
            </SheetHeader>
            <LessonCurriculumSidebar
              courseId={subject.id}
              stages={subject.stages}
              activeStageId={stage.id}
              activeLessonId={activeLesson.id}
              onSelect={() => setMobileTocOpen(false)}
            />
          </SheetContent>
        </Sheet>

        <main
          id="lesson-reader-main"
          className="flex-1 px-5 py-8 sm:px-8 sm:py-12"
        >
          <article className="mx-auto flex w-full max-w-[72ch] flex-col gap-8">
            {/* Lesson Heading */}
            <header className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-pillar-roadmap-bg text-pillar-roadmap-fg hover:bg-pillar-roadmap-bg tabular-nums">
                    Chặng {String(stageIndex + 1).padStart(2, '0')} —{' '}
                    <InlineRichText text={cleanStageTitle(stage.title)} />
                  </Badge>
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                    <ClockIcon className="size-3.5" aria-hidden="true" />
                    ~{activeLesson.estimatedMinutes} phút đọc
                  </span>
                </div>

                {!activeLessonNeedsContent ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={isManualGenerating}
                    className="bg-card text-xs font-medium"
                    onClick={() => void handleGenerateLesson(true)}
                  >
                    {isManualGenerating ? (
                      <Spinner data-icon="inline-start" />
                    ) : (
                      <RefreshCwIcon
                        data-icon="inline-start"
                        aria-hidden="true"
                      />
                    )}
                    {isManualGenerating ? 'Đang biên soạn lại…' : 'Biên soạn lại'}
                  </Button>
                ) : null}
              </div>

              <h1 className="text-3xl font-semibold leading-tight text-foreground sm:text-4xl">
                <InlineRichText text={cleanLessonTitle(activeLesson.title)} />
              </h1>

              {activeLesson.objective && activeLessonNeedsContent ? (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Mục tiêu bài học:{' '}
                  <InlineRichText text={activeLesson.objective} />
                </p>
              ) : null}
            </header>

            <Separator />

            {/* 3 Core Learning Content Blocks (or On-Demand AI Generation State) */}
            {isGeneratingContent && activeLessonNeedsContent ? (
              <section
                aria-label="AI đang biên soạn nội dung chi tiết bài học"
                className="flex flex-col gap-6 rounded-2xl border border-primary/25 bg-card p-6"
              >
                <div className="flex items-center gap-2.5 text-sm font-medium text-pillar-roadmap-fg">
                  <Spinner className="size-4" />
                  <span>
                    AI đang biên soạn nội dung chi tiết cho bài học này từ tài
                    liệu khóa học…
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Nội dung sẽ được lưu tự động sau khi hoàn tất — những lần mở
                  sau sẽ hiển thị ngay lập tức.
                </p>
                <div className="flex flex-col gap-3">
                  <Skeleton className="h-6 w-2/5" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-11/12" />
                  <Skeleton className="h-4 w-4/5" />
                </div>
                <div className="flex flex-col gap-3">
                  <Skeleton className="h-6 w-1/3" />
                  <Skeleton className="h-20 w-full rounded-xl" />
                </div>
              </section>
            ) : currentError && activeLessonNeedsContent ? (
              <section
                aria-label="Lỗi biên soạn nội dung bài học"
                className="flex flex-col items-start gap-4 rounded-2xl border border-destructive/30 bg-card p-6"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-destructive">
                  <AlertTriangleIcon className="size-4 shrink-0" aria-hidden="true" />
                  <span>Chưa thể biên soạn nội dung bài học</span>
                </div>
                <p className="text-sm text-muted-foreground">{currentError}</p>
                <Button
                  type="button"
                  size="sm"
                  disabled={isManualGenerating}
                  className="auth-pressable font-medium"
                  onClick={() => void handleGenerateLesson(false)}
                >
                  <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
                  Thử biên soạn lại
                </Button>
              </section>
            ) : (
              <LessonContentBody
                lesson={activeLesson}
                onAskAiAboutSection={handleAskAiAboutSection}
              />
            )}

            <Separator />

            {/* Bottom Mastery Rating + Manual Stage Completion + Prev/Next */}
            <footer className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-5 sm:p-6">
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    Mức độ hiểu của bạn với bài học này
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Dùng để gắn nhãn ưu tiên ôn lại phần yếu
                  </span>
                </div>

                <div
                  className="grid grid-cols-3 gap-2"
                  role="group"
                  aria-label="Đánh dấu mức độ hiểu bài học"
                >
                  {MASTERY_OPTIONS.map((opt) => {
                    const selected = activeLesson.mastery === opt.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          handleMasteryChange(selected ? 'unrated' : opt.value)
                        }
                        className={cn(
                          'auth-pressable rounded-xl border px-3 py-2.5 text-center text-xs font-semibold focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:text-sm',
                          selected
                            ? opt.activeClass
                            : 'border-border bg-background/60 text-muted-foreground hover:bg-muted hover:text-foreground',
                        )}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <Separator />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <Button
                  type="button"
                  variant={stage.completed ? 'secondary' : 'outline'}
                  size="sm"
                  className="auth-pressable font-medium"
                  onClick={handleToggleStageCompleted}
                >
                  <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
                  {stage.completed
                    ? 'Đã hoàn thành chặng này'
                    : 'Đánh dấu hoàn thành chặng'}
                </Button>

                <div className="flex items-center gap-2">
                  {prevItem ? (
                    <Link
                      to={`/courses/${encodeURIComponent(subject.id)}/stage/${encodeURIComponent(prevItem.stageId)}?lesson=${encodeURIComponent(prevItem.lessonId)}`}
                      className={cn(
                        buttonVariants({ variant: 'outline', size: 'sm' }),
                        'auth-pressable bg-card font-medium',
                      )}
                    >
                      <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
                      Bài trước
                    </Link>
                  ) : null}

                  {nextItem ? (
                    <Link
                      to={`/courses/${encodeURIComponent(subject.id)}/stage/${encodeURIComponent(nextItem.stageId)}?lesson=${encodeURIComponent(nextItem.lessonId)}`}
                      className={cn(
                        buttonVariants({ variant: 'default', size: 'sm' }),
                        'auth-pressable font-medium',
                      )}
                    >
                      Bài tiếp theo
                      <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
                    </Link>
                  ) : (
                    <Link
                      to={`/courses/${encodeURIComponent(subject.id)}?tab=quiz`}
                      className={cn(
                        buttonVariants({ variant: 'default', size: 'sm' }),
                        'auth-pressable font-medium',
                      )}
                    >
                      Chuyển sang luyện Quiz
                      <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </div>
            </footer>
          </article>
        </main>
      </div>

      <AiTutorSheet
        key={aiPrompt ?? 'lesson-ai'}
        open={aiSheetOpen}
        onOpenChange={setAiSheetOpen}
        courseId={subject.id}
        courseName={`${subject.name} — ${activeLesson.title}`}
        documents={subject.documents ?? []}
        stages={subject.stages}
        stageId={stage.id}
        lessonId={activeLesson.id}
        initialPrompt={aiPrompt}
      />
    </div>
  )
}
