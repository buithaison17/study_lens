import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { cn } from 'cn'
import {
  ArrowRightIcon,
  HistoryIcon,
  SparklesIcon,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { toast } from 'sonner'
import { ApiClientError } from '@/lib/apiClient'
import {
  saveActiveQuizSession,
  type ActiveQuizSession,
} from '@/pages/QuizTakePage'
import {
  courseAiService,
  type QuizDifficulty,
} from '@/services/courseAiService'
import type {
  CompletedQuizRecord,
  StudyStage,
} from '@/services/studyService'

interface CourseQuizGeneratorProps {
  courseId: string
  courseName: string
  stages: StudyStage[]
  quizHistory: CompletedQuizRecord[]
  initialStageTitle?: string | null
}

const QUESTION_COUNTS = [3, 5, 8] as const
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
  const [selectedStage, setSelectedStage] = useState<string>(
    initialStageTitle || stages[0]?.title || `Toàn bộ ${courseName}`,
  )
  const [count, setCount] = useState<number>(5)
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium')
  const [isGenerating, setIsGenerating] = useState(false)

  const stageOptions = [
    `Toàn bộ ${courseName}`,
    ...stages.map((s) => s.title),
  ]

  async function handleGenerateAndStart() {
    setIsGenerating(true)
    try {
      const matchedStage = stages.find((s) => s.title === selectedStage)
      const questions = await courseAiService.generateQuiz({
        courseId,
        stageId: matchedStage?.id,
        stageTitle: selectedStage,
        count,
        difficulty,
      })
      const session: ActiveQuizSession = {
        courseId,
        stageTitle: selectedStage,
        difficulty,
        questions,
      }
      saveActiveQuizSession(session)
      navigate(`/courses/${encodeURIComponent(courseId)}/quiz`, {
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
            Chọn chặng cần ôn, số lượng câu và độ khó để mở sang trang làm bài Quiz
            chuyên biệt có bảng số câu hỏi dạng lưới bên phải.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="quiz-stage-select"
              className="text-xs font-medium text-muted-foreground"
            >
              Phạm vi ôn tập
            </label>
            <select
              id="quiz-stage-select"
              value={selectedStage}
              onChange={(e) => setSelectedStage(e.target.value)}
              className="h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {stageOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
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
                    'flex-1 tabular-nums',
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
                    'flex-1',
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
            {isGenerating ? 'AI đang tạo đề Quiz…' : 'AI tạo đề & Vào làm Quiz'}
          </Button>
        </div>
      </section>

      {/* Past Quiz History linking straight to QuizTakePage review mode */}
      <section
        aria-label="Lịch sử các bài Quiz đã làm"
        className="flex flex-col gap-3.5 rounded-2xl border border-border bg-card p-5 sm:p-6"
      >
        <div className="flex items-center gap-2">
          <HistoryIcon className="size-4 text-pillar-quiz-fg" aria-hidden="true" />
          <h3 className="text-lg font-semibold text-foreground">
            Các bài Quiz đã làm ({quizHistory.length})
          </h3>
        </div>

        {quizHistory.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-muted/30 px-4 py-6 text-center text-xs text-muted-foreground">
            Chưa có bài Quiz nào được lưu cho khóa học này. Bấm “AI tạo đề &amp; Vào
            làm Quiz” ở trên để bắt đầu.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {quizHistory.map((record) => {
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
                      {record.stageTitle}
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                      <Badge variant="secondary">
                        {getDifficultyLabel(record.difficulty)}
                      </Badge>
                      <span>{formatDateTime(record.completedAt)}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <Badge className="bg-pillar-roadmap-bg text-pillar-roadmap-fg hover:bg-pillar-roadmap-bg tabular-nums">
                      {record.score}/{record.totalQuestions} câu ({percent}%)
                    </Badge>
                    <Link
                      to={`/courses/${encodeURIComponent(courseId)}/quiz?attempt=${encodeURIComponent(record.id)}`}
                      className={cn(
                        buttonVariants({ variant: 'outline', size: 'sm' }),
                        'auth-pressable bg-card text-xs font-medium',
                      )}
                    >
                      Xem lại bài
                      <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
