import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { cn } from 'cn'
import {
  ArrowRightIcon,
  HistoryIcon,
  SparklesIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { ApiClientError } from '@/lib/apiClient'
import {
  saveActiveQuizSession,
  type ActiveQuizSession,
} from '@/pages/QuizTakePage'
import {
  courseAiService,
  type QuizDifficulty,
} from '@/services/courseAiService'
import {
  cleanLessonTitle,
  cleanStageTitle,
  studyService,
  type CompletedQuizRecord,
  type StudyStage,
} from '@/services/studyService'

interface CourseQuizGeneratorProps {
  courseId: string
  courseName: string
  stages: StudyStage[]
  quizHistory: CompletedQuizRecord[]
  initialStageTitle?: string | null
}

const QUESTION_COUNTS = [15, 30, 40] as const
const INFINITE_PAGE_SIZE = 10

const DIFFICULTIES: { value: QuizDifficulty; label: string }[] = [
  { value: 'basic', label: 'Cơ bản' },
  { value: 'medium', label: 'Trung bình' },
  { value: 'advanced', label: 'Nâng cao' },
]

function getDifficultyLabel(difficulty: QuizDifficulty): string {
  if (difficulty === 'basic') return 'Cơ bản'
  if (difficulty === 'medium') return 'Trung bình'
  return 'Nâng cao'
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(iso))
  } catch {
    return ''
  }
}

export function CourseQuizGenerator({
  courseId,
  courseName,
  stages,
  quizHistory,
  initialStageTitle,
}: CourseQuizGeneratorProps) {
  const navigate = useNavigate()
  const allCourseOption = `Toàn bộ ${courseName}`
  const [selectedStage, setSelectedStage] = useState<string>(
    initialStageTitle || stages[0]?.title || allCourseOption,
  )
  const [selectedLessonId, setSelectedLessonId] = useState<string>('all')
  const [count, setCount] = useState<number>(15)
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium')
  const [reuseQuestionBank, setReuseQuestionBank] = useState<boolean>(true)
  const [isGenerating, setIsGenerating] = useState(false)

  // Infinite loading state for all user quiz attempts
  const [attempts, setAttempts] = useState<CompletedQuizRecord[]>(() =>
    quizHistory.slice(0, INFINITE_PAGE_SIZE),
  )
  const [totalAttempts, setTotalAttempts] = useState<number>(quizHistory.length)
  const [nextPage, setNextPage] = useState<number>(1)
  const [hasMore, setHasMore] = useState<boolean>(
    quizHistory.length > INFINITE_PAGE_SIZE,
  )
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const loadingRef = useRef(false)

  useEffect(() => {
    let active = true
    loadingRef.current = true
    studyService
      .listQuizAttempts(courseId, 0, INFINITE_PAGE_SIZE)
      .then((res) => {
        if (!active) return
        setAttempts(res.items)
        setTotalAttempts(res.total)
        setNextPage(1)
        setHasMore(res.hasMore)
      })
      .catch(() => {
        if (!active) return
        setAttempts(quizHistory.slice(0, INFINITE_PAGE_SIZE))
        setTotalAttempts(quizHistory.length)
        setNextPage(1)
        setHasMore(quizHistory.length > INFINITE_PAGE_SIZE)
      })
      .finally(() => {
        if (active) {
          loadingRef.current = false
        }
      })
    return () => {
      active = false
    }
  }, [courseId, quizHistory])

  const loadMoreAttempts = useCallback(async () => {
    if (loadingRef.current || !hasMore) return
    loadingRef.current = true
    setIsLoadingMore(true)
    try {
      const res = await studyService.listQuizAttempts(
        courseId,
        nextPage,
        INFINITE_PAGE_SIZE,
      )
      setAttempts((prev) => {
        const seen = new Set(prev.map((item) => item.id))
        const appended = res.items.filter((item) => !seen.has(item.id))
        return [...prev, ...appended]
      })
      setTotalAttempts(res.total)
      setNextPage((p) => p + 1)
      setHasMore(res.hasMore)
    } catch {
      // Fallback to slicing pre-fetched course history if request fails transiently
      setAttempts((prev) => {
        const nextSlice = quizHistory.slice(
          prev.length,
          prev.length + INFINITE_PAGE_SIZE,
        )
        const nextLen = prev.length + nextSlice.length
        setHasMore(nextLen < quizHistory.length)
        return [...prev, ...nextSlice]
      })
    } finally {
      loadingRef.current = false
      setIsLoadingMore(false)
    }
  }, [courseId, hasMore, nextPage, quizHistory])

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || !hasMore) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void loadMoreAttempts()
        }
      },
      { rootMargin: '200px' },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [hasMore, loadMoreAttempts])

  const matchedStage = stages.find((s) => s.title === selectedStage)
  const stageLessons = matchedStage?.lessons ?? []
  const matchedLesson = stageLessons.find((l) => l.id === selectedLessonId)

  const stageOptions = [
    { value: allCourseOption, label: allCourseOption },
    ...stages.map((s, idx) => ({
      value: s.title,
      label: `Chặng ${String(idx + 1).padStart(2, '0')}: ${cleanStageTitle(s.title)}`,
    })),
  ]

  const selectedStageLabel =
    stageOptions.find((opt) => opt.value === selectedStage)?.label ??
    selectedStage

  const selectedLessonLabel = matchedLesson
    ? cleanLessonTitle(matchedLesson.title)
    : 'Tất cả bài trong chặng'

  function handleStageChange(nextStage: string | null) {
    if (!nextStage) return
    setSelectedStage(nextStage)
    setSelectedLessonId('all')
  }

  async function handleGenerateAndStart() {
    setIsGenerating(true)
    try {
      const lessonTitle = matchedLesson
        ? cleanLessonTitle(matchedLesson.title)
        : undefined
      const questions = await courseAiService.generateQuiz({
        courseId,
        stageId: matchedStage?.id,
        stageTitle: selectedStage,
        lessonId: matchedLesson?.id,
        lessonTitle,
        count,
        difficulty,
        reuseQuestionBank,
      })
      const draftAttemptId = questions[0]?.attemptId
      const session: ActiveQuizSession = {
        attemptId: draftAttemptId,
        courseId,
        stageId: matchedStage?.id,
        stageTitle: selectedStage,
        lessonId: matchedLesson?.id,
        lessonTitle,
        difficulty,
        questions,
      }
      saveActiveQuizSession(session)
      const targetUrl = draftAttemptId
        ? `/courses/${encodeURIComponent(courseId)}/quiz?attempt=${encodeURIComponent(draftAttemptId)}`
        : `/courses/${encodeURIComponent(courseId)}/quiz`
      navigate(targetUrl, {
        state: { session },
      })
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : 'Không thể tạo bộ Quiz bằng AI lúc này.',
      )
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Configuration bar */}
      <section
        aria-label="Tùy chọn tạo bộ Quiz AI"
        className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:p-6"
      >
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold text-foreground">
            Tạo bộ Quiz từ tài liệu &amp; lộ trình
          </h2>
          <p className="text-xs text-muted-foreground">
            Chọn chặng hoặc bài học cụ thể, số lượng câu (15, 30 hoặc 40 câu) và
            độ khó để mở sang trang làm bài Quiz riêng của bạn.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="quiz-stage-select"
              className="text-xs font-medium text-muted-foreground"
            >
              Phạm vi chặng
            </label>
            <Select value={selectedStage} onValueChange={handleStageChange}>
              <SelectTrigger id="quiz-stage-select" className="h-10 w-full bg-background">
                <SelectValue>{selectedStageLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {stageOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="quiz-lesson-select"
              className="text-xs font-medium text-muted-foreground"
            >
              Bài học cụ thể
            </label>
            <Select
              value={selectedLessonId}
              disabled={stageLessons.length === 0}
              onValueChange={(val) => setSelectedLessonId(val ?? 'all')}
            >
              <SelectTrigger id="quiz-lesson-select" className="h-10 w-full bg-background">
                <SelectValue>
                  {stageLessons.length === 0
                    ? 'Không có bài học con'
                    : selectedLessonLabel}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">Tất cả bài trong chặng</SelectItem>
                  {stageLessons.map((lesson, idx) => (
                    <SelectItem key={lesson.id} value={lesson.id}>
                      Bài {idx + 1}: {cleanLessonTitle(lesson.title)}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Số câu hỏi
            </span>
            <div
              className="flex items-center gap-1.5"
              role="group"
              aria-label="Chọn số câu hỏi"
            >
              {QUESTION_COUNTS.map((n) => (
                <Button
                  key={n}
                  type="button"
                  size="sm"
                  variant={count === n ? 'default' : 'outline'}
                  className={cn(
                    'h-10 flex-1 tabular-nums',
                    count !== n && 'bg-background',
                  )}
                  onClick={() => setCount(n)}
                >
                  {n} câu
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Độ khó
            </span>
            <div
              className="flex items-center gap-1.5"
              role="group"
              aria-label="Chọn độ khó"
            >
              {DIFFICULTIES.map((d) => (
                <Button
                  key={d.value}
                  type="button"
                  size="sm"
                  variant={difficulty === d.value ? 'default' : 'outline'}
                  className={cn(
                    'h-10 flex-1',
                    difficulty !== d.value && 'bg-background',
                  )}
                  onClick={() => setDifficulty(d.value)}
                >
                  {d.label}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <Field
          orientation="horizontal"
          className="items-center justify-between gap-4 rounded-xl border border-border bg-background/60 px-4 py-3"
        >
          <FieldContent>
            <FieldLabel htmlFor="quiz-reuse-bank" className="text-sm font-medium text-foreground">
              Dùng lại câu hỏi liên quan từ ngân hàng
            </FieldLabel>
            <FieldDescription className="text-xs">
              Tự động chọn tối đa ~50% câu hỏi liên quan đã sinh trước đó (ưu tiên câu bạn chưa làm), phần còn lại AI sinh mới theo đợt để tạo đề 15–40 câu nhanh và ổn định hơn.
            </FieldDescription>
          </FieldContent>
          <Switch
            id="quiz-reuse-bank"
            checked={reuseQuestionBank}
            onCheckedChange={setReuseQuestionBank}
          />
        </Field>

        <div>
          <Button
            type="button"
            disabled={isGenerating}
            className="auth-pressable bg-pillar-quiz-fg font-medium text-primary-foreground hover:bg-pillar-quiz-fg/90"
            onClick={() => void handleGenerateAndStart()}
          >
            {isGenerating ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <SparklesIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {isGenerating
              ? `AI đang tạo bộ ${count} câu Quiz…`
              : 'AI tạo đề & Vào làm Quiz'}
          </Button>
        </div>
      </section>

      {/* All User Quizzes with Infinite Loading */}
      <section
        aria-label="Tất cả bài Quiz của bạn"
        className="flex flex-col gap-3.5 rounded-2xl border border-border bg-card p-5 sm:p-6"
      >
        <div className="flex items-center gap-2">
          <HistoryIcon className="size-4 text-pillar-quiz-fg" aria-hidden="true" />
          <h3 className="text-lg font-semibold text-foreground tabular-nums">
            Tất cả bài Quiz của bạn ({totalAttempts})
          </h3>
        </div>

        {attempts.length === 0 && !isLoadingMore ? (
          <p className="rounded-xl border border-dashed border-border bg-muted/30 px-4 py-6 text-center text-xs text-muted-foreground">
            Chưa có bài Quiz nào trong khóa học này. Bấm “AI tạo đề &amp; Vào
            làm Quiz” ở trên để bắt đầu.
          </p>
        ) : (
          <>
            <ul className="flex flex-col gap-3">
              {attempts.map((record) => {
                const isSubmitted = record.submitted !== false
                const percent =
                  record.totalQuestions > 0
                    ? Math.round((record.score / record.totalQuestions) * 100)
                    : 0
                return (
                  <li
                    key={record.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/50 p-4"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="truncate text-sm font-semibold text-foreground">
                        {cleanStageTitle(record.stageTitle)}
                      </span>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                        {record.lessonTitle ? (
                          <Badge variant="outline" className="max-w-xs truncate font-normal">
                            Bài: {cleanLessonTitle(record.lessonTitle)}
                          </Badge>
                        ) : null}
                        <Badge variant="secondary">
                          {getDifficultyLabel(record.difficulty)}
                        </Badge>
                        <span>{formatDateTime(record.completedAt)}</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5">
                      {isSubmitted ? (
                        <Badge className="bg-pillar-roadmap-bg text-pillar-roadmap-fg hover:bg-pillar-roadmap-bg tabular-nums">
                          {record.score}/{record.totalQuestions} câu ({percent}%)
                        </Badge>
                      ) : (
                        <Badge className="bg-pillar-essay-bg text-pillar-essay-fg hover:bg-pillar-essay-bg tabular-nums">
                          Chưa nộp · {record.totalQuestions} câu
                        </Badge>
                      )}
                      <Link
                        to={`/courses/${encodeURIComponent(courseId)}/quiz?attempt=${encodeURIComponent(record.id)}`}
                        className={cn(
                          buttonVariants({
                            variant: isSubmitted ? 'outline' : 'default',
                            size: 'sm',
                          }),
                          'auth-pressable text-xs font-medium',
                          isSubmitted && 'bg-card',
                        )}
                      >
                        {isSubmitted ? 'Xem lại bài' : 'Vào làm bài'}
                        <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
                      </Link>
                    </div>
                  </li>
                )
              })}
            </ul>

            <div
              ref={sentinelRef}
              className="flex items-center justify-center py-2"
            >
              {isLoadingMore ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Spinner className="size-4" />
                  <span>Đang tải thêm bài Quiz…</span>
                </div>
              ) : hasMore ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-xs text-muted-foreground"
                  onClick={() => void loadMoreAttempts()}
                >
                  Tải thêm bài Quiz
                </Button>
              ) : attempts.length > INFINITE_PAGE_SIZE ? (
                <span className="text-xs text-muted-foreground tabular-nums">
                  Đã hiển thị toàn bộ {totalAttempts} bài Quiz
                </span>
              ) : null}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
