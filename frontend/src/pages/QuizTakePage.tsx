import { useEffect, useState } from 'react'
import {
  Link,
  useLocation,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import { cn } from 'cn'
import { toast } from 'sonner'
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  BookOpenIcon,
  CheckCircle2Icon,
  ListChecksIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SparklesIcon,
  XCircleIcon,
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
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { ApiClientError } from '@/lib/apiClient'
import {
  courseAiService,
  type GeneratedQuizQuestion,
  type QuizDifficulty,
} from '@/services/courseAiService'
import {
  cleanLessonTitle,
  studyService,
  type QuizWeaknessAnalysis,
  type StudySubject,
} from '@/services/studyService'

export interface ActiveQuizSession {
  attemptId?: string
  courseId: string
  stageId?: string
  stageTitle: string
  lessonId?: string
  lessonTitle?: string
  difficulty: QuizDifficulty
  questions: GeneratedQuizQuestion[]
}

const ACTIVE_QUIZ_STORAGE_KEY = 'studylens_active_quiz_session'

export function saveActiveQuizSession(session: ActiveQuizSession): void {
  try {
    sessionStorage.setItem(ACTIVE_QUIZ_STORAGE_KEY, JSON.stringify(session))
  } catch {
    // Ignore storage errors
  }
}

function readActiveQuizSession(courseId?: string): ActiveQuizSession | null {
  try {
    const raw = sessionStorage.getItem(ACTIVE_QUIZ_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as ActiveQuizSession
    if (courseId && parsed.courseId !== courseId) return null
    return parsed
  } catch {
    return null
  }
}

function getDifficultyLabel(difficulty: QuizDifficulty): string {
  if (difficulty === 'basic') return 'Cơ bản'
  if (difficulty === 'medium') return 'Trung bình'
  return 'Nâng cao'
}

export function QuizTakePage() {
  const { courseId } = useParams<{ courseId: string }>()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const attemptId = searchParams.get('attempt')

  const [subject, setSubject] = useState<StudySubject | null>(null)
  const [isLoading, setIsLoading] = useState(() => Boolean(courseId))
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [submitted, setSubmitted] = useState<boolean>(false)
  const [isRetaking, setIsRetaking] = useState<boolean>(false)
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false)
  const [persistedAttemptId, setPersistedAttemptId] = useState<
    string | undefined
  >(undefined)
  const [weaknessAnalysis, setWeaknessAnalysis] =
    useState<QuizWeaknessAnalysis | null>(null)
  const [isAnalyzingWeakness, setIsAnalyzingWeakness] = useState(false)
  const [weaknessError, setWeaknessError] = useState<string | null>(null)

  useEffect(() => {
    if (!courseId) return
    let active = true
    studyService
      .getCourse(courseId)
      .then((data) => {
        if (!active) return
        setSubject(data)
        if (attemptId) {
          const attempt = data.quizHistory?.find((h) => h.id === attemptId)
          if (attempt) {
            const initial: Record<string, number> = {}
            attempt.questions.forEach((q, idx) => {
              if (q.selectedIndex >= 0) {
                initial[`${attempt.id}_q_${idx}`] = q.selectedIndex
              }
            })
            setAnswers(initial)
            setSubmitted(attempt.submitted !== false)
            setPersistedAttemptId(attempt.id)
            setWeaknessAnalysis(attempt.weaknessAnalysis ?? null)
            setWeaknessError(null)
          }
        }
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
  }, [courseId, attemptId])

  const historicalAttempt = attemptId
    ? subject?.quizHistory?.find((h) => h.id === attemptId) ?? null
    : null

  const stateSession = (location.state as { session?: ActiveQuizSession } | null)
    ?.session
  const activeSession: ActiveQuizSession | null = historicalAttempt
    ? {
        attemptId: historicalAttempt.submitted === false ? historicalAttempt.id : undefined,
        courseId: courseId ?? '',
        stageId: historicalAttempt.stageId,
        stageTitle: historicalAttempt.stageTitle,
        lessonId: historicalAttempt.lessonId,
        lessonTitle: historicalAttempt.lessonTitle,
        difficulty: historicalAttempt.difficulty,
        questions: historicalAttempt.questions.map((q, idx) => ({
          id: `${historicalAttempt.id}_q_${idx}`,
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
        })),
      }
    : (stateSession ?? readActiveQuizSession(courseId))

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner className="size-4" />
          <span>Đang tải bộ đề Quiz…</span>
        </div>
      </div>
    )
  }

  if (!subject || !activeSession || activeSession.questions.length === 0) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-6">
        <Empty className="max-w-md rounded-2xl border border-dashed border-border bg-card p-8">
          <EmptyHeader>
            <EmptyTitle className="text-xl font-semibold text-foreground">
              Chưa có bộ đề Quiz nào đang mở
            </EmptyTitle>
            <EmptyDescription>
              Hãy quay lại trang chi tiết khóa học để AI tạo bộ Quiz mới hoặc chọn
              một bài đã làm.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link
              to={
                courseId
                  ? `/courses/${encodeURIComponent(courseId)}?tab=quiz`
                  : '/'
              }
              className={cn(buttonVariants({ variant: 'default', size: 'sm' }))}
            >
              <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
              Quay lại khóa học
            </Link>
          </EmptyContent>
        </Empty>
      </div>
    )
  }

  const questions = activeSession.questions
  const answeredCount = Object.keys(answers).length
  const unansweredCount = questions.length - answeredCount
  const score = questions.reduce(
    (sum, q) => sum + (answers[q.id] === q.correctIndex ? 1 : 0),
    0,
  )
  const percent = Math.round((score / questions.length) * 100)

  const missedItems = questions
    .map((q, idx) => ({
      questionNumber: idx + 1,
      prompt: q.prompt,
      options: q.options,
      selectedIndex: answers[q.id] ?? -1,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
      isMissed: answers[q.id] !== q.correctIndex,
    }))
    .filter((item) => item.isMissed)

  async function runWeaknessAnalysis(
    targetAttemptId?: string,
    overrideMissed = missedItems,
  ) {
    if (!subject || !activeSession || overrideMissed.length === 0) return
    setIsAnalyzingWeakness(true)
    setWeaknessError(null)
    const resolvedAttemptId =
      targetAttemptId ??
      persistedAttemptId ??
      (isRetaking ? undefined : activeSession.attemptId)
    try {
      const analysis = await courseAiService.analyzeQuizWeaknesses({
        courseId: subject.id,
        attemptId: resolvedAttemptId,
        stageTitle: activeSession.stageTitle,
        lessonTitle: activeSession.lessonTitle,
        missedQuestions: overrideMissed.map((item) => ({
          questionNumber: item.questionNumber,
          prompt: item.prompt,
          options: item.options,
          selectedIndex: item.selectedIndex,
          correctIndex: item.correctIndex,
          explanation: item.explanation,
        })),
      })
      setWeaknessAnalysis(analysis)
      if (resolvedAttemptId) {
        setSubject((prev) =>
          prev
            ? {
                ...prev,
                quizHistory: prev.quizHistory?.map((item) =>
                  item.id === resolvedAttemptId
                    ? { ...item, weaknessAnalysis: analysis }
                    : item,
                ),
              }
            : prev,
        )
      }
    } catch (error) {
      setWeaknessError(
        error instanceof ApiClientError
          ? error.message
          : 'AI chưa thể phân tích điểm yếu lúc này. Bạn có thể thử lại sau.',
      )
    } finally {
      setIsAnalyzingWeakness(false)
    }
  }

  const masteryVerdict =
    percent >= 85
      ? 'Nắm rất chắc kiến thức chặng này'
      : percent >= 60
        ? 'Nắm khá ổn, cần củng cố thêm vài điểm hay nhầm'
        : 'Cần ôn lại kỹ lý thuyết nền tảng trước khi làm lại'

  function scrollToQuestion(index: number) {
    const el = document.getElementById(`quiz-question-${index + 1}`)
    if (!el) return
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    el.scrollIntoView({
      behavior: prefersReduced ? 'auto' : 'smooth',
      block: 'start',
    })
  }

  async function handleConfirmSubmit() {
    if (!subject || !activeSession) return
    const currentMissed = missedItems
    setConfirmSubmitOpen(false)
    setSubmitted(true)
    setWeaknessAnalysis(null)
    setWeaknessError(null)

    let savedAttemptId: string | undefined = isRetaking
      ? undefined
      : activeSession.attemptId

    try {
      const updatedCourse = await studyService.saveQuizAttempt(subject.id, {
        attemptId: savedAttemptId,
        stageId: activeSession.stageId,
        stageTitle: activeSession.stageTitle,
        lessonId: activeSession.lessonId,
        lessonTitle: activeSession.lessonTitle,
        difficulty: activeSession.difficulty,
        score,
        totalQuestions: questions.length,
        questions: questions.map((q) => ({
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.correctIndex,
          selectedIndex: answers[q.id] ?? -1,
          explanation: q.explanation,
        })),
      })
      setSubject(updatedCourse)
      const matchedId =
        savedAttemptId &&
        updatedCourse.quizHistory?.some((h) => h.id === savedAttemptId)
          ? savedAttemptId
          : updatedCourse.quizHistory?.[0]?.id
      savedAttemptId = matchedId
      setPersistedAttemptId(matchedId)
      toast.success('Đã lưu kết quả Quiz vào lịch sử khóa học.')
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : 'Đã chấm bài nhưng chưa lưu được vào máy chủ.',
      )
    }

    if (currentMissed.length > 0) {
      void runWeaknessAnalysis(savedAttemptId, currentMissed)
    }

    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    })
  }

  function handleRetry() {
    setAnswers({})
    setSubmitted(false)
    setIsRetaking(true)
    setPersistedAttemptId(undefined)
    setWeaknessAnalysis(null)
    setWeaknessError(null)
    setIsAnalyzingWeakness(false)
  }

  return (
    <div className="auth-canvas flex min-h-dvh flex-col text-foreground">
      <a
        href="#quiz-questions-column"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Chuyển tới danh sách câu hỏi
      </a>

      {/* Sticky Quiz Top Bar */}
      <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              to={`/courses/${encodeURIComponent(subject.id)}?tab=quiz`}
              className={cn(
                buttonVariants({ variant: 'ghost', size: 'sm' }),
                'shrink-0 text-muted-foreground hover:text-foreground',
              )}
            >
              <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
              <span className="hidden sm:inline">Về khóa học</span>
            </Link>
            <Separator orientation="vertical" className="h-5" />
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold text-foreground">
                {subject.name}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {activeSession.stageTitle}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Badge className="bg-pillar-quiz-bg text-pillar-quiz-fg hover:bg-pillar-quiz-bg">
              {getDifficultyLabel(activeSession.difficulty)}
            </Badge>
            <Badge
              variant="secondary"
              className="tabular-nums"
            >
              {submitted
                ? `Đúng ${score}/${questions.length} (${percent}%)`
                : `Đã làm ${answeredCount}/${questions.length}`}
            </Badge>
          </div>
        </div>
      </header>

      {/* 2-Column Quiz Layout: Left Questions (8 cols) | Right Number Grid (4 cols) */}
      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-start gap-6 px-5 py-7 sm:px-8 lg:grid-cols-12">
        {/* Left Column: Quiz Questions */}
        <section
          id="quiz-questions-column"
          aria-label="Danh sách câu hỏi trắc nghiệm"
          className="flex flex-col gap-5 lg:col-span-8"
        >
          {submitted ? (
            <section
              aria-label="Kết quả bài Quiz và gợi ý bổ sung kiến thức"
              className="auth-alert-enter flex flex-col gap-4 rounded-2xl border border-primary/30 bg-card p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <CheckCircle2Icon
                      className="size-5 text-pillar-roadmap-fg"
                      aria-hidden="true"
                    />
                    <h2 className="font-heading text-2xl font-semibold text-foreground tabular-nums">
                      Bạn làm đúng {score}/{questions.length} câu ({percent}%)
                    </h2>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {masteryVerdict} — phạm vi: {activeSession.stageTitle}.
                  </p>
                </div>

                <Badge className="bg-pillar-roadmap-bg text-pillar-roadmap-fg hover:bg-pillar-roadmap-bg tabular-nums">
                  {missedItems.length === 0
                    ? 'Không có câu sai'
                    : `Cần xem lại ${missedItems.length} câu`}
                </Badge>
              </div>

              <Separator />

              {missedItems.length === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-pillar-roadmap-bg/40 p-4 text-sm text-pillar-roadmap-fg">
                  <span>
                    Xuất sắc! Bạn đã trả lời chính xác toàn bộ câu hỏi. Hãy chuyển
                    sang luyện Tự luận hoặc tăng độ khó để đào sâu hơn.
                  </span>
                  <Link
                    to={`/courses/${encodeURIComponent(subject.id)}?tab=essay`}
                    className={cn(
                      buttonVariants({ size: 'sm' }),
                      'auth-pressable shrink-0 font-medium',
                    )}
                  >
                    <BookOpenIcon data-icon="inline-start" aria-hidden="true" />
                    Luyện Tự luận
                  </Link>
                </div>
              ) : (
                <div className="flex flex-col gap-3.5 rounded-xl border border-bento-streak-border bg-bento-streak-bg p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-pillar-essay-fg">
                      <SparklesIcon
                        className="size-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {weaknessAnalysis
                          ? `AI chẩn đoán kiến thức cần bổ sung (${weaknessAnalysis.weakAreas.length} mảng yếu)`
                          : `Phần kiến thức cần bổ sung (${missedItems.length} câu cần xem lại)`}
                      </span>
                    </div>

                    {!isAnalyzingWeakness ? (
                      <Button
                        type="button"
                        variant={weaknessAnalysis ? 'outline' : 'default'}
                        size="xs"
                        className={cn(
                          weaknessAnalysis ? 'bg-card' : 'auth-pressable',
                        )}
                        onClick={() => void runWeaknessAnalysis()}
                      >
                        {weaknessAnalysis ? (
                          <>
                            <RefreshCwIcon
                              data-icon="inline-start"
                              aria-hidden="true"
                            />
                            Phân tích lại
                          </>
                        ) : (
                          <>
                            <SparklesIcon
                              data-icon="inline-start"
                              aria-hidden="true"
                            />
                            AI phân tích điểm yếu
                          </>
                        )}
                      </Button>
                    ) : null}
                  </div>

                  {isAnalyzingWeakness ? (
                    <div className="flex flex-col gap-3 rounded-xl bg-card/90 p-4">
                      <div className="flex items-center gap-2 text-xs font-medium text-pillar-essay-fg">
                        <Spinner className="size-4" />
                        <span>
                          AI đang đọc {missedItems.length} câu làm sai để chẩn
                          đoán lỗ hổng kiến thức và gợi ý bài cần ôn lại…
                        </span>
                      </div>
                      <div className="flex flex-col gap-2">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3.5 w-full" />
                        <Skeleton className="h-3.5 w-5/6" />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {missedItems.map((item) => (
                          <Button
                            key={item.questionNumber}
                            type="button"
                            variant="outline"
                            size="xs"
                            className="bg-card"
                            onClick={() =>
                              scrollToQuestion(item.questionNumber - 1)
                            }
                          >
                            Xem câu {item.questionNumber}
                          </Button>
                        ))}
                      </div>
                    </div>
                  ) : weaknessAnalysis ? (
                    <div className="flex flex-col gap-3">
                      <p className="rounded-xl bg-card/85 px-3.5 py-2.5 text-sm leading-relaxed text-foreground">
                        <InlineRichText text={weaknessAnalysis.summary} />
                      </p>

                      <ul className="flex flex-col gap-2.5">
                        {weaknessAnalysis.weakAreas.map((area, areaIdx) => {
                          const lessonHref = area.suggestedStageId
                            ? area.suggestedLessonId
                              ? `/courses/${encodeURIComponent(subject.id)}/stage/${encodeURIComponent(area.suggestedStageId)}?lesson=${encodeURIComponent(area.suggestedLessonId)}`
                              : `/courses/${encodeURIComponent(subject.id)}/stage/${encodeURIComponent(area.suggestedStageId)}`
                            : null
                          const lessonLabel = area.suggestedLessonTitle
                            ? cleanLessonTitle(area.suggestedLessonTitle)
                            : ''

                          return (
                            <li
                              key={`${area.topic}-${areaIdx}`}
                              className="flex flex-col gap-2 rounded-xl bg-card/95 p-3.5 text-xs"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <h3 className="text-sm font-semibold text-foreground">
                                  <InlineRichText text={area.topic} />
                                </h3>
                                {area.questionNumbers.length > 0 ? (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {area.questionNumbers.map((num) => (
                                      <Button
                                        key={num}
                                        type="button"
                                        variant="outline"
                                        size="xs"
                                        className="bg-card tabular-nums"
                                        onClick={() =>
                                          scrollToQuestion(num - 1)
                                        }
                                      >
                                        Câu {num}
                                      </Button>
                                    ))}
                                  </div>
                                ) : null}
                              </div>

                              {area.whyMistaken ? (
                                <p className="leading-relaxed text-muted-foreground">
                                  <span className="font-medium text-foreground">
                                    Lý do hay nhầm:{' '}
                                  </span>
                                  <InlineRichText text={area.whyMistaken} />
                                </p>
                              ) : null}

                              {area.studyAction ? (
                                <p className="leading-relaxed text-pillar-essay-fg">
                                  <span className="font-semibold">
                                    Cần bổ sung:{' '}
                                  </span>
                                  <InlineRichText text={area.studyAction} />
                                </p>
                              ) : null}

                              {lessonHref ? (
                                <div className="pt-1">
                                  <Link
                                    to={lessonHref}
                                    className={cn(
                                      buttonVariants({
                                        variant: 'outline',
                                        size: 'xs',
                                      }),
                                      'bg-card font-medium text-primary hover:text-primary',
                                    )}
                                  >
                                    <BookOpenIcon
                                      data-icon="inline-start"
                                      aria-hidden="true"
                                    />
                                    {lessonLabel
                                      ? `Ôn lại bài: ${lessonLabel}`
                                      : 'Ôn lại chặng liên quan'}
                                  </Link>
                                </div>
                              ) : null}
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  ) : (
                    <>
                      {weaknessError ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-card/90 px-3.5 py-2.5 text-xs text-destructive">
                          <span className="flex items-center gap-1.5">
                            <AlertTriangleIcon
                              className="size-4 shrink-0"
                              aria-hidden="true"
                            />
                            {weaknessError}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            className="bg-card"
                            onClick={() => void runWeaknessAnalysis()}
                          >
                            Thử lại
                          </Button>
                        </div>
                      ) : null}

                      <ul className="flex flex-col gap-2.5">
                        {missedItems.map((item) => (
                          <li
                            key={item.questionNumber}
                            className="flex flex-col justify-between gap-2 rounded-xl bg-card/90 p-3.5 text-xs sm:flex-row sm:items-start"
                          >
                            <div className="flex min-w-0 flex-1 flex-col gap-1">
                              <span className="font-semibold text-foreground">
                                Câu {item.questionNumber}:{' '}
                                <InlineRichText text={item.prompt} />
                              </span>
                              <span className="leading-relaxed text-pillar-essay-fg">
                                Cần ôn kỹ:{' '}
                                <InlineRichText text={item.explanation} />
                              </span>
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              className="shrink-0 bg-card"
                              onClick={() =>
                                scrollToQuestion(item.questionNumber - 1)
                              }
                            >
                              Xem câu {item.questionNumber}
                            </Button>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              )}
            </section>
          ) : null}

          {questions.map((q, idx) => {
            const chosen = answers[q.id]
            const isCorrect = submitted && chosen === q.correctIndex
            const isWrong = submitted && chosen !== q.correctIndex

            return (
              <article
                key={q.id}
                id={`quiz-question-${idx + 1}`}
                className={cn(
                  'scroll-mt-24 flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6',
                  isCorrect
                    ? 'border-pillar-roadmap-fg/40'
                    : isWrong
                      ? 'border-destructive/40'
                      : 'border-border',
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-sans text-base font-semibold leading-snug text-foreground">
                    <span className="mr-2 inline-flex rounded-md bg-pillar-quiz-bg px-2 py-0.5 text-xs font-bold text-pillar-quiz-fg tabular-nums">
                      Câu {idx + 1}
                    </span>
                    <InlineRichText text={q.prompt} />
                  </h2>

                  {submitted ? (
                    isCorrect ? (
                      <CheckCircle2Icon
                        className="mt-0.5 size-5 shrink-0 text-pillar-roadmap-fg"
                        aria-label="Làm đúng"
                      />
                    ) : (
                      <XCircleIcon
                        className="mt-0.5 size-5 shrink-0 text-destructive"
                        aria-label="Làm sai"
                      />
                    )
                  ) : null}
                </div>

                <div
                  className="flex flex-col gap-2.5"
                  role="group"
                  aria-label={`Các lựa chọn cho câu ${idx + 1}`}
                >
                  {q.options.map((opt, optIdx) => {
                    const isSelected = chosen === optIdx
                    const isRightOption = optIdx === q.correctIndex
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={submitted}
                        aria-pressed={isSelected}
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                        }
                        className={cn(
                          'auth-pressable flex items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                          submitted && isRightOption
                            ? 'border-pillar-roadmap-fg bg-pillar-roadmap-bg/45 font-medium text-foreground'
                            : submitted && isSelected && !isRightOption
                              ? 'border-destructive bg-destructive/10 text-foreground'
                              : isSelected
                                ? 'border-pillar-quiz-fg bg-pillar-quiz-bg/50 font-medium text-foreground'
                                : 'border-border bg-background/60 text-foreground hover:bg-muted',
                        )}
                      >
                        <span
                          className={cn(
                            'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold',
                            submitted && isRightOption
                              ? 'bg-pillar-roadmap-fg text-primary-foreground'
                              : submitted && isSelected && !isRightOption
                                ? 'bg-destructive text-primary-foreground'
                                : isSelected
                                  ? 'bg-pillar-quiz-fg text-primary-foreground'
                                  : 'bg-muted text-muted-foreground',
                          )}
                        >
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span className="flex-1 leading-relaxed">
                          <InlineRichText text={opt} />
                        </span>
                      </button>
                    )
                  })}
                </div>

                {submitted ? (
                  <p className="rounded-xl bg-muted/70 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      Giải thích:{' '}
                    </span>
                    <InlineRichText text={q.explanation} />
                  </p>
                ) : null}
              </article>
            )
          })}
        </section>

        {/* Right Column: Sticky Question Number Grid Navigator */}
        <aside
          aria-label="Bảng điều hướng số câu hỏi"
          className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-20 lg:col-span-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ListChecksIcon
                className="size-4 text-pillar-quiz-fg"
                aria-hidden="true"
              />
              <h2 className="font-sans text-sm font-semibold text-foreground">
                Danh sách câu hỏi
              </h2>
            </div>
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {answeredCount}/{questions.length} đã làm
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const hasAnswered = answers[q.id] !== undefined
              const isCorrect = submitted && answers[q.id] === q.correctIndex
              const isWrong = submitted && answers[q.id] !== q.correctIndex

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => scrollToQuestion(idx)}
                  aria-label={`Chuyển tới câu ${idx + 1}${
                    submitted
                      ? isCorrect
                        ? ' (làm đúng)'
                        : ' (làm sai)'
                      : hasAnswered
                        ? ' (đã làm)'
                        : ' (chưa làm)'
                  }`}
                  className={cn(
                    'auth-pressable flex h-10 items-center justify-center rounded-xl border text-sm font-semibold tabular-nums focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                    isCorrect
                      ? 'border-pillar-roadmap-fg bg-pillar-roadmap-fg text-primary-foreground'
                      : isWrong
                        ? 'border-destructive bg-destructive text-primary-foreground'
                        : hasAnswered
                          ? 'border-pillar-quiz-fg bg-pillar-quiz-bg text-pillar-quiz-fg'
                          : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  {idx + 1}
                </button>
              )
            })}
          </div>

          {/* Color Legend */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground">
            {submitted ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-3 rounded-sm bg-pillar-roadmap-fg"
                    aria-hidden="true"
                  />
                  Làm đúng ({score})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-3 rounded-sm bg-destructive"
                    aria-hidden="true"
                  />
                  Làm sai ({questions.length - score})
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-3 rounded-sm border border-pillar-quiz-fg bg-pillar-quiz-bg"
                    aria-hidden="true"
                  />
                  Đã làm
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-3 rounded-sm border border-border bg-background"
                    aria-hidden="true"
                  />
                  Chưa làm
                </span>
              </>
            )}
          </div>

          <Separator />

          {!submitted ? (
            <Button
              type="button"
              size="lg"
              disabled={answeredCount === 0}
              className="auth-pressable h-11 w-full font-medium"
              onClick={() => setConfirmSubmitOpen(true)}
            >
              Nộp bài &amp; chấm điểm
            </Button>
          ) : (
            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="auth-pressable h-10 w-full bg-card font-medium"
                onClick={handleRetry}
              >
                <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                Làm lại bộ đề này
              </Button>
              <Link
                to={`/courses/${encodeURIComponent(subject.id)}?tab=quiz`}
                className={cn(
                  buttonVariants({ variant: 'default', size: 'lg' }),
                  'auth-pressable h-10 w-full font-medium',
                )}
              >
                Về trang khóa học
              </Link>
            </div>
          )}
        </aside>
      </main>

      {/* Submit Confirmation Modal */}
      <AlertDialog open={confirmSubmitOpen} onOpenChange={setConfirmSubmitOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận nộp bài Quiz?</AlertDialogTitle>
            <AlertDialogDescription className="tabular-nums">
              Bạn đã trả lời {answeredCount}/{questions.length} câu hỏi.
              {unansweredCount > 0
                ? ` Hiện vẫn còn ${unansweredCount} câu chưa chọn đáp án (các câu bỏ trống sẽ tính là chưa đúng).`
                : ' Tất cả câu hỏi đã được chọn đáp án. Bạn có chắc chắn muốn nộp bài để chấm điểm ngay không?'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Quay lại kiểm tra</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmSubmit}>
              Xác nhận nộp bài
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
