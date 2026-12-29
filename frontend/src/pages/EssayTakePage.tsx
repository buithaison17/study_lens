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
  PenLineIcon,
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
import { Checkbox } from '@/components/ui/checkbox'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty'
import { Field, FieldLabel } from '@/components/ui/field'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { ApiClientError } from '@/lib/apiClient'
import {
  courseAiService,
  type EssayPromptStyle,
  type GeneratedEssayExercise,
} from '@/services/courseAiService'
import {
  cleanLessonTitle,
  cleanStageTitle,
  studyService,
  type QuizWeaknessAnalysis,
  type StudySubject,
} from '@/services/studyService'

export interface ActiveEssaySession {
  attemptId?: string
  courseId: string
  stageId?: string
  stageTitle: string
  lessonId?: string
  lessonTitle?: string
  style: EssayPromptStyle
  exercises: GeneratedEssayExercise[]
}

interface GradedEssayResult {
  passed: boolean
  scorePercent: number
  feedback: string
  missingPoints: string[]
  suggestedImprovements: string[]
}

const ACTIVE_ESSAY_STORAGE_KEY = 'studylens_active_essay_session'

export function saveActiveEssaySession(session: ActiveEssaySession): void {
  try {
    sessionStorage.setItem(ACTIVE_ESSAY_STORAGE_KEY, JSON.stringify(session))
  } catch {
    // Ignore storage errors
  }
}

function readActiveEssaySession(courseId?: string): ActiveEssaySession | null {
  try {
    const raw = sessionStorage.getItem(ACTIVE_ESSAY_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as ActiveEssaySession
    if (courseId && parsed.courseId !== courseId) return null
    return parsed
  } catch {
    return null
  }
}

function getStyleLabel(style: EssayPromptStyle): string {
  if (style === 'compare') return 'So sánh đối chiếu'
  if (style === 'case') return 'Tình huống vận dụng'
  return 'Phân tích khái niệm'
}

export function EssayTakePage() {
  const { courseId } = useParams<{ courseId: string }>()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const attemptId = searchParams.get('attempt')

  const [subject, setSubject] = useState<StudySubject | null>(null)
  const [isLoading, setIsLoading] = useState(() => Boolean(courseId))
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [checkedMap, setCheckedMap] = useState<
    Record<string, Record<number, boolean>>
  >({})
  const [gradedResults, setGradedResults] = useState<
    Record<string, GradedEssayResult>
  >({})
  const [submitted, setSubmitted] = useState<boolean>(false)
  const [isRetaking, setIsRetaking] = useState<boolean>(false)
  const [isGrading, setIsGrading] = useState<boolean>(false)
  const [gradingProgress, setGradingProgress] = useState<{
    current: number
    total: number
  } | null>(null)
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
          const attempt = data.essayHistory?.find((h) => h.id === attemptId)
          if (attempt) {
            const nextDrafts: Record<string, string> = {}
            const nextChecked: Record<string, Record<number, boolean>> = {}
            const nextGraded: Record<string, GradedEssayResult> = {}
            const isAttemptSubmitted = attempt.submitted !== false

            if (attempt.items && attempt.items.length > 0) {
              attempt.items.forEach((item, idx) => {
                const key = `${attempt.id}_e_${idx}`
                nextDrafts[key] = item.draft ?? ''
                const map: Record<number, boolean> = {}
                ;(item.checkedIndices ?? []).forEach((i) => {
                  map[i] = true
                })
                nextChecked[key] = map
                if (isAttemptSubmitted) {
                  nextGraded[key] = {
                    passed: item.passed,
                    scorePercent:
                      item.scorePercent ?? (item.passed ? 75 : 40),
                    feedback: item.aiFeedback ?? '',
                    missingPoints: item.missingPoints ?? [],
                    suggestedImprovements: item.suggestedImprovements ?? [],
                  }
                }
              })
            } else {
              const key = `${attempt.id}_e_0`
              nextDrafts[key] = attempt.draft
              const map: Record<number, boolean> = {}
              for (let i = 0; i < attempt.checkedCount; i += 1) {
                map[i] = true
              }
              nextChecked[key] = map
              if (isAttemptSubmitted) {
                const passedLegacy =
                  (attempt.passedCount ??
                    (attempt.checkedCount >= attempt.rubricPoints.length - 1
                      ? 1
                      : 0)) > 0
                nextGraded[key] = {
                  passed: passedLegacy,
                  scorePercent: passedLegacy ? 75 : 40,
                  feedback: attempt.aiFeedback,
                  missingPoints: [],
                  suggestedImprovements: [],
                }
              }
            }
            setDrafts(nextDrafts)
            setCheckedMap(nextChecked)
            setGradedResults(nextGraded)
            setSubmitted(isAttemptSubmitted)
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
    ? subject?.essayHistory?.find((h) => h.id === attemptId) ?? null
    : null

  const stateSession = (
    location.state as { session?: ActiveEssaySession } | null
  )?.session

  const activeSession: ActiveEssaySession | null = historicalAttempt
    ? {
        attemptId:
          historicalAttempt.submitted === false
            ? historicalAttempt.id
            : undefined,
        courseId: courseId ?? '',
        stageId: historicalAttempt.stageId,
        stageTitle: historicalAttempt.stageTitle,
        lessonId: historicalAttempt.lessonId,
        lessonTitle: historicalAttempt.lessonTitle,
        style: historicalAttempt.style,
        exercises:
          historicalAttempt.items && historicalAttempt.items.length > 0
            ? historicalAttempt.items.map((item, idx) => ({
                id: `${historicalAttempt.id}_e_${idx}`,
                topicTitle: historicalAttempt.stageTitle,
                prompt: item.prompt,
                structureHint: item.structureHint,
                rubricPoints: item.rubricPoints,
              }))
            : [
                {
                  id: `${historicalAttempt.id}_e_0`,
                  topicTitle: historicalAttempt.stageTitle,
                  prompt: historicalAttempt.prompt,
                  structureHint:
                    'Cấu trúc 3 phần: Mở bài – Thân bài – Kết luận.',
                  rubricPoints: historicalAttempt.rubricPoints,
                },
              ],
      }
    : (stateSession ?? readActiveEssaySession(courseId))

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner className="size-4" />
          <span>Đang tải đề Tự luận…</span>
        </div>
      </div>
    )
  }

  if (!subject || !activeSession || activeSession.exercises.length === 0) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-6">
        <Empty className="max-w-md rounded-2xl border border-dashed border-border bg-card p-8">
          <EmptyHeader>
            <EmptyTitle className="text-xl font-semibold text-foreground">
              Chưa có đề Tự luận nào đang mở
            </EmptyTitle>
            <EmptyDescription>
              Hãy quay lại trang chi tiết khóa học để AI tạo bộ đề Tự luận mới hoặc
              mở lại bài đã làm.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link
              to={
                courseId
                  ? `/courses/${encodeURIComponent(courseId)}?tab=essay`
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

  const exercises = activeSession.exercises

  const evaluations = exercises.map((ex, idx) => {
    const draft = drafts[ex.id] ?? ''
    const checked = checkedMap[ex.id] ?? {}
    const checkedIndices = Object.entries(checked)
      .filter(([, v]) => v)
      .map(([k]) => Number(k))
    const savedGrade = gradedResults[ex.id]
    if (savedGrade) {
      return {
        exercise: ex,
        questionNumber: idx + 1,
        draft,
        checkedIndices,
        passed: savedGrade.passed,
        scorePercent: savedGrade.scorePercent,
        feedback: savedGrade.feedback,
        missingPoints: savedGrade.missingPoints,
        suggestedImprovements: savedGrade.suggestedImprovements,
      }
    }
    const heuristic = courseAiService.evaluateEssayAnswer({
      draft,
      rubricPoints: ex.rubricPoints,
      checkedCount: checkedIndices.length,
    })
    return {
      exercise: ex,
      questionNumber: idx + 1,
      draft,
      checkedIndices,
      passed: heuristic.passed,
      scorePercent: heuristic.passed ? 75 : 35,
      feedback: heuristic.feedback,
      missingPoints: [] as string[],
      suggestedImprovements: [] as string[],
    }
  })

  const writtenCount = exercises.filter(
    (ex) => (drafts[ex.id] ?? '').trim().length > 0,
  ).length
  const unwrittenCount = exercises.length - writtenCount
  const passedCount = evaluations.filter((ev) => ev.passed).length
  const averageScore = Math.round(
    evaluations.reduce((sum, ev) => sum + ev.scorePercent, 0) /
      Math.max(1, evaluations.length),
  )
  const needWorkItems = evaluations.filter(
    (ev) => !ev.passed || ev.scorePercent < 80,
  )

  function scrollToQuestion(index: number) {
    const el = document.getElementById(`essay-question-${index + 1}`)
    if (!el) return
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    el.scrollIntoView({
      behavior: prefersReduced ? 'auto' : 'smooth',
      block: 'start',
    })
  }

  async function runWeaknessAnalysis(
    targetAttemptId?: string,
    overrideWeak = needWorkItems,
  ) {
    if (!subject || !activeSession || overrideWeak.length === 0) return
    setIsAnalyzingWeakness(true)
    setWeaknessError(null)
    const resolvedAttemptId =
      targetAttemptId ??
      persistedAttemptId ??
      (isRetaking ? undefined : activeSession.attemptId)
    try {
      const analysis = await courseAiService.analyzeEssayWeaknesses({
        courseId: subject.id,
        attemptId: resolvedAttemptId,
        stageTitle: activeSession.stageTitle,
        lessonTitle: activeSession.lessonTitle,
        weakItems: overrideWeak.map((item) => ({
          questionNumber: item.questionNumber,
          prompt: item.exercise.prompt,
          draft: item.draft.trim(),
          scorePercent: item.scorePercent,
          aiFeedback: item.feedback,
          missingPoints: item.missingPoints,
        })),
      })
      setWeaknessAnalysis(analysis)
      if (resolvedAttemptId) {
        setSubject((prev) =>
          prev
            ? {
                ...prev,
                essayHistory: prev.essayHistory?.map((item) =>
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

  async function handleConfirmSubmit() {
    if (!subject || !activeSession || isGrading) return
    setConfirmSubmitOpen(false)
    setIsGrading(true)
    setWeaknessAnalysis(null)
    setWeaknessError(null)
    setGradingProgress({ current: 0, total: exercises.length })

    const nextGraded: Record<string, GradedEssayResult> = {}
    const evaluatedItems: typeof evaluations = []

    for (let i = 0; i < exercises.length; i += 1) {
      const ex = exercises[i]
      const draftText = (drafts[ex.id] ?? '').trim()
      const checked = checkedMap[ex.id] ?? {}
      const checkedIndices = Object.entries(checked)
        .filter(([, v]) => v)
        .map(([k]) => Number(k))

      setGradingProgress({ current: i + 1, total: exercises.length })

      let grade: GradedEssayResult
      if (draftText.length === 0) {
        grade = {
          passed: false,
          scorePercent: 0,
          feedback:
            'Bạn chưa viết nội dung cho câu này. Hãy ôn lại lý thuyết nền tảng và triển khai đủ 3 phần Mở bài – Thân bài – Kết luận.',
          missingPoints: ex.rubricPoints,
          suggestedImprovements: [
            'Phác nhanh dàn ý dựa trên khung chấm điểm trước khi viết chi tiết.',
          ],
        }
      } else {
        try {
          const aiRes = await courseAiService.evaluateEssayWithAi({
            courseId: subject.id,
            prompt: ex.prompt,
            rubricPoints: ex.rubricPoints,
            draft: draftText,
            checkedIndices,
          })
          grade = {
            passed: aiRes.passed,
            scorePercent: aiRes.scorePercent,
            feedback: aiRes.feedback,
            missingPoints: aiRes.missingPoints ?? [],
            suggestedImprovements: aiRes.suggestedImprovements ?? [],
          }
        } catch {
          const fallback = courseAiService.evaluateEssayAnswer({
            draft: draftText,
            rubricPoints: ex.rubricPoints,
            checkedCount: checkedIndices.length,
          })
          grade = {
            passed: fallback.passed,
            scorePercent: fallback.passed ? 70 : 40,
            feedback: fallback.feedback,
            missingPoints: [],
            suggestedImprovements: [],
          }
        }
      }

      nextGraded[ex.id] = grade
      evaluatedItems.push({
        exercise: ex,
        questionNumber: i + 1,
        draft: draftText,
        checkedIndices,
        passed: grade.passed,
        scorePercent: grade.scorePercent,
        feedback: grade.feedback,
        missingPoints: grade.missingPoints,
        suggestedImprovements: grade.suggestedImprovements,
      })
    }

    setGradedResults(nextGraded)
    setSubmitted(true)
    setIsGrading(false)
    setGradingProgress(null)

    const finalPassedCount = evaluatedItems.filter((ev) => ev.passed).length
    const finalWeakItems = evaluatedItems.filter(
      (ev) => !ev.passed || ev.scorePercent < 80,
    )
    const firstEval = evaluatedItems[0]

    let savedAttemptId: string | undefined = isRetaking
      ? undefined
      : activeSession.attemptId

    try {
      const updatedCourse = await studyService.saveEssayAttempt(subject.id, {
        attemptId: savedAttemptId,
        stageId: activeSession.stageId,
        stageTitle: activeSession.stageTitle,
        lessonId: activeSession.lessonId,
        lessonTitle: activeSession.lessonTitle,
        style: activeSession.style,
        prompt: firstEval.exercise.prompt,
        draft: firstEval.draft,
        rubricPoints: firstEval.exercise.rubricPoints,
        checkedCount: firstEval.checkedIndices.length,
        aiFeedback: firstEval.feedback,
        passedCount: finalPassedCount,
        totalQuestions: exercises.length,
        items: evaluatedItems.map((ev) => ({
          prompt: ev.exercise.prompt,
          structureHint: ev.exercise.structureHint,
          draft: ev.draft,
          rubricPoints: ev.exercise.rubricPoints,
          checkedIndices: ev.checkedIndices,
          passed: ev.passed,
          aiFeedback: ev.feedback,
          scorePercent: ev.scorePercent,
          missingPoints: ev.missingPoints,
          suggestedImprovements: ev.suggestedImprovements,
        })),
      })
      setSubject(updatedCourse)
      const matchedId =
        savedAttemptId &&
        updatedCourse.essayHistory?.some((h) => h.id === savedAttemptId)
          ? savedAttemptId
          : updatedCourse.essayHistory?.[0]?.id
      savedAttemptId = matchedId
      setPersistedAttemptId(matchedId)
      toast.success('AI đã chấm xong và lưu bài Tự luận vào lịch sử khóa học.')
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : 'Đã chấm bài nhưng chưa lưu được vào máy chủ.',
      )
    }

    if (finalWeakItems.length > 0) {
      void runWeaknessAnalysis(savedAttemptId, finalWeakItems)
    }

    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    })
  }

  function handleRetry() {
    setDrafts({})
    setCheckedMap({})
    setGradedResults({})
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
        href="#essay-questions-column"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Chuyển tới danh sách câu tự luận
      </a>

      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              to={`/courses/${encodeURIComponent(subject.id)}?tab=essay`}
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
                {cleanStageTitle(activeSession.stageTitle)}
                {activeSession.lessonTitle
                  ? ` · ${cleanLessonTitle(activeSession.lessonTitle)}`
                  : ''}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Badge className="bg-pillar-essay-bg text-pillar-essay-fg hover:bg-pillar-essay-bg">
              {getStyleLabel(activeSession.style)}
            </Badge>
            <Badge variant="secondary" className="tabular-nums">
              {submitted
                ? `Đạt ${passedCount}/${exercises.length} (${averageScore}%)`
                : `Đã viết ${writtenCount}/${exercises.length}`}
            </Badge>
          </div>
        </div>
      </header>

      {/* 2-Column Layout: Left Essay Questions (8 cols) | Right Number Grid (4 cols) */}
      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-start gap-6 px-5 py-7 sm:px-8 lg:grid-cols-12">
        <section
          id="essay-questions-column"
          aria-label="Danh sách câu hỏi tự luận"
          className="flex flex-col gap-5 lg:col-span-8"
        >
          {isGrading ? (
            <section
              aria-label="AI đang chấm bài tự luận"
              className="flex flex-col gap-3 rounded-2xl border border-primary/30 bg-card p-5 sm:p-6"
            >
              <div className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
                <Spinner className="size-4 text-primary" />
                <span className="tabular-nums">
                  AI đang chấm bài tự luận của bạn
                  {gradingProgress
                    ? ` (câu ${gradingProgress.current}/${gradingProgress.total})…`
                    : '…'}
                </span>
              </div>
              <div className="flex flex-col gap-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3.5 w-full" />
              </div>
            </section>
          ) : null}

          {submitted ? (
            <section
              aria-label="Kết quả bài Tự luận và phần kiến thức cần bổ sung"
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
                      Bạn đạt {passedCount}/{exercises.length} câu (điểm TB{' '}
                      {averageScore}%)
                    </h2>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Phạm vi: {cleanStageTitle(activeSession.stageTitle)} (
                    {getStyleLabel(activeSession.style)}).
                  </p>
                </div>

                <Badge className="bg-pillar-roadmap-bg text-pillar-roadmap-fg hover:bg-pillar-roadmap-bg tabular-nums">
                  {needWorkItems.length === 0
                    ? 'Đạt tốt toàn bộ câu'
                    : `Cần củng cố ${needWorkItems.length} câu`}
                </Badge>
              </div>

              <Separator />

              {needWorkItems.length === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-pillar-roadmap-bg/40 p-4 text-sm text-pillar-roadmap-fg">
                  <span>
                    Xuất sắc! Tất cả câu tự luận đều đạt điểm cao, đủ ý trọng tâm
                    và lập luận rõ ràng.
                  </span>
                  <Link
                    to={`/courses/${encodeURIComponent(subject.id)}?tab=quiz`}
                    className={cn(
                      buttonVariants({ size: 'sm' }),
                      'auth-pressable shrink-0 font-medium',
                    )}
                  >
                    <BookOpenIcon data-icon="inline-start" aria-hidden="true" />
                    Luyện thêm Quiz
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
                          : `Phần kiến thức cần bổ sung (${needWorkItems.length} câu cần cải thiện)`}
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
                          AI đang tổng hợp các ý còn thiếu trong bài tự luận để
                          gợi ý kiến thức &amp; bài học cần ôn lại…
                        </span>
                      </div>
                      <div className="flex flex-col gap-2">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3.5 w-full" />
                        <Skeleton className="h-3.5 w-5/6" />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {needWorkItems.map((item) => (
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
                                    Điểm còn thiếu / chưa chặt:{' '}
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
                        {needWorkItems.map((item) => (
                          <li
                            key={item.questionNumber}
                            className="flex flex-col justify-between gap-2 rounded-xl bg-card/90 p-3.5 text-xs sm:flex-row sm:items-start"
                          >
                            <div className="flex min-w-0 flex-1 flex-col gap-1">
                              <span className="font-semibold text-foreground">
                                Câu {item.questionNumber}:{' '}
                                <InlineRichText text={item.exercise.prompt} />
                              </span>
                              <span className="leading-relaxed text-pillar-essay-fg">
                                Góp ý: <InlineRichText text={item.feedback} />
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

          {evaluations.map((ev, idx) => {
            const ex = ev.exercise
            const wordCount = ev.draft.trim().split(/\s+/).filter(Boolean).length
            const checked = checkedMap[ex.id] ?? {}

            return (
              <article
                key={ex.id}
                id={`essay-question-${idx + 1}`}
                className={cn(
                  'scroll-mt-24 flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6',
                  submitted && ev.passed
                    ? 'border-pillar-roadmap-fg/40'
                    : submitted && !ev.passed
                      ? 'border-destructive/40'
                      : 'border-border',
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-sans text-base font-semibold leading-snug text-foreground">
                    <span className="mr-2 inline-flex rounded-md bg-pillar-essay-bg px-2 py-0.5 text-xs font-bold text-pillar-essay-fg tabular-nums">
                      Câu {idx + 1}
                    </span>
                    <InlineRichText text={ex.prompt} />
                  </h2>

                  {submitted ? (
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge
                        variant="secondary"
                        className={cn(
                          'tabular-nums',
                          ev.passed
                            ? 'bg-pillar-roadmap-bg text-pillar-roadmap-fg'
                            : 'bg-destructive/15 text-destructive',
                        )}
                      >
                        {ev.scorePercent}%
                      </Badge>
                      {ev.passed ? (
                        <CheckCircle2Icon
                          className="size-5 text-pillar-roadmap-fg"
                          aria-label="Đạt yêu cầu"
                        />
                      ) : (
                        <XCircleIcon
                          className="size-5 text-destructive"
                          aria-label="Cần bổ sung ý"
                        />
                      )}
                    </div>
                  ) : null}
                </div>

                <p className="rounded-xl bg-bento-streak-bg/70 px-3.5 py-2.5 text-xs leading-relaxed text-pillar-essay-fg">
                  <InlineRichText text={ex.structureHint} />
                </p>

                <Field>
                  <div className="flex items-center justify-between gap-2">
                    <FieldLabel htmlFor={`essay-input-${ex.id}`}>
                      Bài viết / dàn ý của bạn
                    </FieldLabel>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {wordCount} từ
                    </span>
                  </div>
                  <Textarea
                    id={`essay-input-${ex.id}`}
                    rows={5}
                    disabled={submitted || isGrading}
                    value={ev.draft}
                    placeholder="Trình bày câu trả lời rõ 3 phần: Mở bài, Thân bài (kèm ví dụ), Kết luận…"
                    className="bg-background text-sm"
                    onChange={(e) =>
                      setDrafts((prev) => ({ ...prev, [ex.id]: e.target.value }))
                    }
                  />
                </Field>

                <div className="flex flex-col gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Tự đối chiếu khung ý chấm điểm ({ev.checkedIndices.length}/
                    {ex.rubricPoints.length} ý):
                  </span>
                  <ul className="flex flex-col gap-2">
                    {ex.rubricPoints.map((point, pIdx) => (
                      <li key={point} className="flex items-start gap-2.5">
                        <Checkbox
                          id={`essay-${ex.id}-rubric-${pIdx}`}
                          disabled={submitted || isGrading}
                          checked={Boolean(checked[pIdx])}
                          className="mt-0.5"
                          onCheckedChange={(val) =>
                            setCheckedMap((prev) => ({
                              ...prev,
                              [ex.id]: {
                                ...(prev[ex.id] ?? {}),
                                [pIdx]: Boolean(val),
                              },
                            }))
                          }
                        />
                        <label
                          htmlFor={`essay-${ex.id}-rubric-${pIdx}`}
                          className="cursor-pointer text-xs leading-relaxed text-foreground"
                        >
                          <InlineRichText text={point} />
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>

                {submitted ? (
                  <div
                    className={cn(
                      'flex flex-col gap-2 rounded-xl px-4 py-3 text-xs leading-relaxed',
                      ev.passed
                        ? 'bg-pillar-roadmap-bg/45 text-pillar-roadmap-fg'
                        : 'bg-destructive/10 text-destructive',
                    )}
                  >
                    <p>
                      <span className="font-semibold">Nhận xét AI: </span>
                      <InlineRichText text={ev.feedback} />
                    </p>
                    {ev.missingPoints.length > 0 ? (
                      <div className="flex flex-col gap-1">
                        <span className="font-semibold">Ý còn thiếu:</span>
                        <ul className="flex list-disc flex-col gap-0.5 pl-4">
                          {ev.missingPoints.map((pt, mIdx) => (
                            <li key={`${pt}-${mIdx}`}>
                              <InlineRichText text={pt} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {ev.suggestedImprovements.length > 0 ? (
                      <div className="flex flex-col gap-1 text-foreground">
                        <span className="font-semibold">Gợi ý cải thiện:</span>
                        <ul className="flex list-disc flex-col gap-0.5 pl-4">
                          {ev.suggestedImprovements.map((tip, sIdx) => (
                            <li key={`${tip}-${sIdx}`}>
                              <InlineRichText text={tip} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </article>
            )
          })}
        </section>

        {/* Right Sticky Column: Number Grid Navigator */}
        <aside
          aria-label="Bảng điều hướng câu tự luận"
          className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-20 lg:col-span-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PenLineIcon
                className="size-4 text-pillar-essay-fg"
                aria-hidden="true"
              />
              <h2 className="font-sans text-sm font-semibold text-foreground">
                Danh sách câu tự luận
              </h2>
            </div>
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {writtenCount}/{exercises.length} đã viết
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {evaluations.map((ev, idx) => {
              const hasWritten = ev.draft.trim().length > 0
              return (
                <button
                  key={ev.exercise.id}
                  type="button"
                  onClick={() => scrollToQuestion(idx)}
                  aria-label={`Chuyển tới câu ${idx + 1}${
                    submitted
                      ? ev.passed
                        ? ' (đạt yêu cầu)'
                        : ' (cần bổ sung)'
                      : hasWritten
                        ? ' (đã viết)'
                        : ' (chưa viết)'
                  }`}
                  className={cn(
                    'auth-pressable flex h-10 items-center justify-center rounded-xl border text-sm font-semibold tabular-nums focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                    submitted && ev.passed
                      ? 'border-pillar-roadmap-fg bg-pillar-roadmap-fg text-primary-foreground'
                      : submitted && !ev.passed
                        ? 'border-destructive bg-destructive text-primary-foreground'
                        : hasWritten
                          ? 'border-bento-streak-accent bg-pillar-essay-bg text-pillar-essay-fg'
                          : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  {idx + 1}
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground">
            {submitted ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-3 rounded-sm bg-pillar-roadmap-fg"
                    aria-hidden="true"
                  />
                  Đạt yêu cầu ({passedCount})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-3 rounded-sm bg-destructive"
                    aria-hidden="true"
                  />
                  Chưa đạt ({exercises.length - passedCount})
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-3 rounded-sm border border-bento-streak-accent bg-pillar-essay-bg"
                    aria-hidden="true"
                  />
                  Đã viết
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-3 rounded-sm border border-border bg-background"
                    aria-hidden="true"
                  />
                  Chưa viết
                </span>
              </>
            )}
          </div>

          <Separator />

          {!submitted ? (
            <Button
              type="button"
              size="lg"
              disabled={writtenCount === 0 || isGrading}
              className="auth-pressable h-11 w-full font-medium"
              onClick={() => setConfirmSubmitOpen(true)}
            >
              {isGrading ? <Spinner data-icon="inline-start" /> : null}
              {isGrading ? 'AI đang chấm bài…' : 'Nộp bài & AI chấm điểm'}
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
                to={`/courses/${encodeURIComponent(subject.id)}?tab=essay`}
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
            <AlertDialogTitle>Xác nhận nộp bài Tự luận?</AlertDialogTitle>
            <AlertDialogDescription className="tabular-nums">
              Bạn đã viết {writtenCount}/{exercises.length} câu tự luận.
              {unwrittenCount > 0
                ? ` Hiện vẫn còn ${unwrittenCount} câu chưa viết bài (các câu bỏ trống sẽ tính 0%).`
                : ' Tất cả câu đều đã có bài viết. Bạn có chắc chắn muốn nộp bài để AI chấm điểm và phân tích kiến thức yếu ngay không?'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Quay lại kiểm tra</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleConfirmSubmit()}>
              Xác nhận nộp bài
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
