import { useEffect, useRef, useState, type FormEvent } from 'react'
import { cn } from 'cn'
import { SendIcon, SparklesIcon, Trash2Icon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import {
  courseAiService,
  type AiChatMessage,
} from '@/services/courseAiService'
import type { CourseDocument, StudyStage } from '@/services/studyService'

interface AiTutorSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  courseName: string
  documents: CourseDocument[]
  stages: StudyStage[]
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
  courseName,
  documents,
  stages,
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
  const listEndRef = useRef<HTMLDivElement>(null)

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
      const reply = await courseAiService.askTutor({
        courseName,
        documents,
        stages,
        question: trimmed,
      })
      const aiMsg: AiChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: reply,
        createdAt: new Date().toISOString(),
      }
      setMessages((prev) => [...prev, aiMsg])
    } finally {
      setIsSending(false)
    }
  }

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isSending])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void sendQuestion(input)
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

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 overscroll-contain bg-card p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-border bg-bento-library-bg/50 px-5 py-4 pr-12">
          <div className="flex items-center justify-between gap-2">
            <SheetTitle className="flex items-center gap-2 font-heading text-xl text-foreground">
              <SparklesIcon
                className="size-5 text-pillar-quiz-fg"
                aria-hidden="true"
              />
              Hỏi AI trợ giảng
            </SheetTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Xóa lịch sử trò chuyện"
              onClick={handleClear}
            >
              <Trash2Icon aria-hidden="true" />
            </Button>
          </div>
          <SheetDescription className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <Badge className="bg-bento-library-bg text-bento-library-fg hover:bg-bento-library-bg">
              {courseName}
            </Badge>
            <span className="tabular-nums text-muted-foreground">
              {documents.length > 0
                ? `Đang dùng ${documents.length} tài liệu đã tải lên`
                : 'Dựa trên lộ trình khóa học'}
            </span>
          </SheetDescription>
        </SheetHeader>

        {/* Messages */}
        <div
          className="flex flex-1 flex-col gap-3 overflow-y-auto px-5 py-4"
          aria-live="polite"
        >
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                'max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line',
                msg.role === 'user'
                  ? 'self-end bg-primary text-primary-foreground'
                  : 'self-start bg-muted text-foreground',
              )}
            >
              {msg.content}
            </div>
          ))}

          {isSending ? (
            <div className="inline-flex items-center gap-2 self-start rounded-2xl bg-muted px-4 py-2.5 text-xs text-muted-foreground">
              <Spinner />
              <span>AI đang tổng hợp câu trả lời…</span>
            </div>
          ) : null}

          <div ref={listEndRef} />
        </div>

        {/* Quick prompts + Input */}
        <div className="flex flex-col gap-3 border-t border-border bg-background/60 p-4">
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

          <form onSubmit={handleSubmit}>
            <InputGroup className="h-11 bg-card">
              <InputGroupInput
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
      </SheetContent>
    </Sheet>
  )
}
