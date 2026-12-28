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
  saveActiveEssaySession,
  type ActiveEssaySession,
} from '@/pages/EssayTakePage'
import {
  courseAiService,
  type EssayPromptStyle,
} from '@/services/courseAiService'
import type {
  CompletedEssayRecord,
  StudyStage,
} from '@/services/studyService'

interface CourseEssayGeneratorProps {
  courseId: string
  courseName: string
  stages: StudyStage[]
  essayHistory: CompletedEssayRecord[]
  initialStageTitle?: string | null
}

const ESSAY_COUNTS = [2, 3, 4] as const
const ESSAY_STYLES: { value: EssayPromptStyle; label: string }[] = [
  { value: 'analysis', label: 'Phân tích khái niệm' },
  { value: 'compare', label: 'So sánh đối chiếu' },
  { value: 'case', label: 'Tình huống vận dụng' },
]

function getStyleLabel(style: EssayPromptStyle): string {
  if (style === 'compare') return 'So sánh đối chiếu'
  if (style === 'case') return 'Tình huống vận dụng'
  return 'Phân tích khái niệm'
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

export function CourseEssayGenerator({
  courseId,
  courseName,
  stages,
  essayHistory,
  initialStageTitle,
}: CourseEssayGeneratorProps) {
  const navigate = useNavigate()
  const [selectedStage, setSelectedStage] = useState<string>(
    initialStageTitle || stages[0]?.title || `Toàn bộ ${courseName}`,
  )
  const [count, setCount] = useState<number>(3)
  const [style, setStyle] = useState<EssayPromptStyle>('analysis')
  const [isGenerating, setIsGenerating] = useState(false)

  const stageOptions = [
    `Toàn bộ ${courseName}`,
    ...stages.map((s) => s.title),
  ]

  async function handleGenerateAndStart() {
    setIsGenerating(true)
    try {
      const matchedStage = stages.find((s) => s.title === selectedStage)
      const exercises = await courseAiService.generateEssaySet({
        courseId,
        stageId: matchedStage?.id,
        stageTitle: selectedStage,
        count,
        style,
      })
      const session: ActiveEssaySession = {
        courseId,
        stageTitle: selectedStage,
        style,
        exercises,
      }
      saveActiveEssaySession(session)
      navigate(`/courses/${encodeURIComponent(courseId)}/essay`, {
        state: { session },
      })
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : 'Không thể tạo bộ Tự luận bằng AI lúc này.',
      )
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Config bar */}
      <section
        aria-label="Tùy chọn tạo bộ bài tập Tự luận AI"
        className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:p-6"
      >
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold text-foreground">
            Tạo bộ bài tập Tự luận &amp; khung ý chấm điểm
          </h2>
          <p className="text-xs text-muted-foreground">
            Chọn chặng kiến thức, số câu tự luận và dạng đề để mở sang trang làm
            bài Tự luận chuyên biệt có bảng số câu dạng lưới bên phải.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="essay-stage-select"
              className="text-xs font-medium text-muted-foreground"
            >
              Chặng kiến thức
            </label>
            <select
              id="essay-stage-select"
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
              Số câu tự luận
            </span>
            <div
              className="flex items-center gap-1.5"
              role="group"
              aria-label="Chọn số câu tự luận"
            >
              {ESSAY_COUNTS.map((n) => (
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
              Dạng đề tự luận
            </span>
            <select
              aria-label="Chọn dạng đề tự luận"
              value={style}
              onChange={(e) => setStyle(e.target.value as EssayPromptStyle)}
              className="h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {ESSAY_STYLES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <Button
            type="button"
            disabled={isGenerating}
            className="auth-pressable bg-bento-streak-accent font-medium text-primary-foreground hover:bg-bento-streak-accent/90"
            onClick={() => void handleGenerateAndStart()}
          >
            {isGenerating ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <SparklesIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {isGenerating
              ? 'AI đang soạn đề Tự luận…'
              : 'AI tạo đề & Vào làm Tự luận'}
          </Button>
        </div>
      </section>

      {/* Past Essay History linking straight to EssayTakePage review mode */}
      <section
        aria-label="Lịch sử các bài Tự luận đã làm"
        className="flex flex-col gap-3.5 rounded-2xl border border-border bg-card p-5 sm:p-6"
      >
        <div className="flex items-center gap-2">
          <HistoryIcon className="size-4 text-pillar-essay-fg" aria-hidden="true" />
          <h3 className="text-lg font-semibold text-foreground">
            Các bài Tự luận đã làm ({essayHistory.length})
          </h3>
        </div>

        {essayHistory.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-muted/30 px-4 py-6 text-center text-xs text-muted-foreground">
            Chưa có bài Tự luận nào được lưu cho khóa học này. Bấm “AI tạo đề &amp;
            Vào làm Tự luận” ở trên để bắt đầu.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {essayHistory.map((record) => {
              const total = record.totalQuestions ?? 1
              const passed =
                record.passedCount ??
                (record.checkedCount >= record.rubricPoints.length - 1 ? 1 : 0)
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
                      <Badge className="bg-pillar-essay-bg text-pillar-essay-fg hover:bg-pillar-essay-bg">
                        {getStyleLabel(record.style)}
                      </Badge>
                      <span>{formatDateTime(record.completedAt)}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <Badge className="bg-pillar-roadmap-bg text-pillar-roadmap-fg hover:bg-pillar-roadmap-bg tabular-nums">
                      Đạt {passed}/{total} câu
                    </Badge>
                    <Link
                      to={`/courses/${encodeURIComponent(courseId)}/essay?attempt=${encodeURIComponent(record.id)}`}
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
