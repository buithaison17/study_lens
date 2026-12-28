import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { cn } from 'cn'
import {
  Maximize2Icon,
  MessageCircleIcon,
  MinusIcon,
  SendIcon,
  SparklesIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { RichBlockText } from '@/components/course/RichText'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
import { ApiClientError } from '@/lib/apiClient'
import {
  courseAiService,
  type AiChatMessage,
} from '@/services/courseAiService'
import type { CourseDocument, StudyStage } from '@/services/studyService'

interface AiTutorSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  courseId: string
  courseName: string
  documents: CourseDocument[]
  stages: StudyStage[]
  stageId?: string
  lessonId?: string
  initialPrompt?: string | null
}

const QUICK_PROMPTS = [
  'Tóm tắt ý chính chặng học hiện tại',
  'Cho ví dụ thực tế dễ nhớ cho khái niệm khó nhất',
  'Những lỗi hay mất điểm khi làm bài thi môn này',
] as const

export function AiTutorSheet({
  open,
  onOpenChange,
  courseId,
  courseName,
  documents,
  stageId,
  lessonId,
  initialPrompt,
}: AiTutorSheetProps) {
  const [messages, setMessages] = useState<AiChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      content: `Chào bạn! Mình là trợ giảng AI cho môn ${courseName}. Bạn có thể hỏi bất kỳ khái niệm nào trong tài liệu hoặc nhờ giải thích sâu một chặng trong lộ trình.`,
      createdAt: new Date().toISOString(),
    },
  ])
  const [input, setInput] = useState(initialPrompt ?? '')
  const [isSending, setIsSending] = useState(false)
  const [minimized, setMinimized] = useState(false)
  const listEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  async function sendQuestion(questionText: string) {
    const trimmed = questionText.trim()
    if (!trimmed || isSending) return

    const userMsg: AiChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setIsSending(true)

    try {
      const history = messages
        .filter((m) => m.id !== 'welcome')
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content }))
      const result = await courseAiService.askTutor({
        courseId,
        question: trimmed,
        stageId,
        lessonId,
        history,
      })
      const aiMsg: AiChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: result.answer,
        createdAt: new Date().toISOString(),
      }
      setMessages((prev) => [...prev, aiMsg])
    } catch (error) {
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Không thể kết nối AI Trợ giảng lúc này. Vui lòng thử lại.'
      toast.error(msg)
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          content: msg,
          createdAt: new Date().toISOString(),
        },
      ])
    } finally {
      setIsSending(false)
    }
  }

  useEffect(() => {
    if (!open || minimized) return
    listEndRef.current?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    })
  }, [messages, isSending, open, minimized])

  useEffect(() => {
    if (open && !minimized) {
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open, minimized])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void sendQuestion(input)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      onOpenChange(false)
    }
  }

  function handleClear() {
    setMessages([
      {
        id: `welcome_${Date.now()}`,
        role: 'assistant',
        content: `Đã làm mới cuộc trò chuyện cho môn ${courseName}. Bạn muốn hỏi nội dung nào tiếp theo?`,
        createdAt: new Date().toISOString(),
      },
    ])
  }

  // Floating launcher button when closed
  if (!open) {
    return (
      <div className="fixed right-5 bottom-5 z-40">
        <Button
          type="button"
          size="lg"
          aria-label="Mở chatbox AI trợ giảng"
          onClick={() => {
            setMinimized(false)
            onOpenChange(true)
          }}
          className="auth-pressable size-13 rounded-full bg-pillar-quiz-fg p-0 text-primary-foreground shadow-lg hover:bg-pillar-quiz-fg/90"
        >
          <MessageCircleIcon className="size-6" aria-hidden="true" />
        </Button>
      </div>
    )
  }

  // Compact minimized pill bar
  if (minimized) {
    return (
      <section
        aria-label="Chatbox AI trợ giảng đang thu gọn"
        onKeyDown={handleKeyDown}
        className="chatbox-pop-enter fixed right-4 bottom-4 z-40 flex w-72 items-center justify-between gap-2 rounded-2xl border border-border bg-card px-4 py-3 shadow-xl sm:right-6 sm:bottom-6"
      >
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-pillar-quiz-bg text-pillar-quiz-fg"
            aria-hidden="true"
          >
            <SparklesIcon className="size-4" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-semibold text-foreground">
              Hỏi AI trợ giảng
            </span>
            <span className="truncate text-[11px] text-muted-foreground">
              {courseName}
            </span>
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Mở rộng chatbox"
            onClick={() => setMinimized(false)}
          >
            <Maximize2Icon className="size-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Đóng chatbox"
            onClick={() => {
              setMinimized(false)
              onOpenChange(false)
            }}
          >
            <XIcon className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </section>
    )
  }

  const showQuickPrompts = messages.length <= 1

  return (
    <section
      aria-label="Chatbox hỏi AI trợ giảng"
      onKeyDown={handleKeyDown}
      className="chatbox-pop-enter fixed right-4 bottom-4 z-40 flex h-[min(560px,calc(100dvh-5rem))] w-[calc(100vw-2rem)] flex-col overflow-hidden overscroll-contain rounded-2xl border border-border bg-card shadow-2xl sm:right-6 sm:bottom-6 sm:w-[392px]"
    >
      {/* Chatbox Header */}
      <header className="flex flex-col gap-1.5 border-b border-border bg-bento-library-bg/60 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-pillar-quiz-fg text-primary-foreground"
              aria-hidden="true"
            >
              <SparklesIcon className="size-4" />
            </span>
            <h2 className="truncate font-heading text-lg font-semibold text-foreground">
              Hỏi AI trợ giảng
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Xóa lịch sử trò chuyện"
              onClick={handleClear}
            >
              <Trash2Icon className="size-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Thu gọn chatbox"
              onClick={() => setMinimized(true)}
            >
              <MinusIcon className="size-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Đóng chatbox"
              onClick={() => onOpenChange(false)}
            >
              <XIcon className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge className="max-w-[180px] truncate bg-bento-library-bg text-bento-library-fg hover:bg-bento-library-bg">
            {courseName}
          </Badge>
          <span className="truncate text-muted-foreground tabular-nums">
            {documents.length > 0
              ? `Đang dùng ${documents.length} tài liệu`
              : 'Dựa trên lộ trình khóa học'}
          </span>
        </div>
      </header>

      {/* Messages Feed */}
      <div
        className="flex flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain px-4 py-3.5"
        aria-live="polite"
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={cn(
              'max-w-[86%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed',
              msg.role === 'user'
                ? 'self-end rounded-br-sm bg-primary text-primary-foreground whitespace-pre-line'
                : 'self-start rounded-bl-sm bg-muted text-foreground',
            )}
          >
            {msg.role === 'assistant' ? (
              <RichBlockText
                text={msg.content}
                paragraphClassName="text-sm leading-relaxed text-foreground"
              />
            ) : (
              msg.content
            )}
          </div>
        ))}

        {isSending ? (
          <div className="inline-flex items-center gap-2 self-start rounded-2xl rounded-bl-sm bg-muted px-3.5 py-2 text-xs text-muted-foreground">
            <Spinner />
            <span>AI đang trả lời…</span>
          </div>
        ) : null}

        <div ref={listEndRef} />
      </div>

      {/* Quick Prompts + Composer */}
      <div className="flex flex-col gap-2.5 border-t border-border bg-background/70 p-3">
        {showQuickPrompts ? (
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={isSending}
                onClick={() => void sendQuestion(q)}
                className="rounded-full border border-border bg-card px-2.5 py-1 text-left text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        ) : null}

        <form onSubmit={handleSubmit}>
          <InputGroup className="h-10 bg-card">
            <InputGroupInput
              ref={inputRef}
              aria-label="Nhập câu hỏi cho AI trợ giảng"
              value={input}
              disabled={isSending}
              placeholder="Đặt câu hỏi về tài liệu hoặc bài tập…"
              className="h-full px-3 text-sm"
              onChange={(e) => setInput(e.target.value)}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                type="submit"
                size="icon-sm"
                variant="default"
                disabled={!input.trim() || isSending}
                aria-label="Gửi câu hỏi"
              >
                <SendIcon aria-hidden="true" />
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        </form>
      </div>
    </section>
  )
}
