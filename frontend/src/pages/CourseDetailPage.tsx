import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { cn } from 'cn'
import {
  ArrowLeftIcon,
  CalendarIcon,
  FileTextIcon,
  GlobeIcon,
  ListChecksIcon,
  LockIcon,
  PenLineIcon,
  RouteIcon,
  SparklesIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { AiTutorSheet } from '@/components/course/AiTutorSheet'
import { CourseDocumentsDialog } from '@/components/course/CourseDocumentsDialog'
import { CourseEssayGenerator } from '@/components/course/CourseEssayGenerator'
import { CourseQuizGenerator } from '@/components/course/CourseQuizGenerator'
import { CourseRoadmapList } from '@/components/course/CourseRoadmapList'
import { DashboardShell } from '@/components/dashboard/DashboardShell'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ApiClientError } from '@/lib/apiClient'
import {
  formatExamDate,
  getDaysUntilExam,
  studyService,
  type CourseDocument,
  type StudySubject,
} from '@/services/studyService'

function getErrMsg(error: unknown, fallback: string): string {
  return error instanceof ApiClientError ? error.message : fallback
}

export function CourseDetailPage() {
  const { courseId } = useParams<{ courseId: string }>()
  const [searchParams, setSearchParams] = useSearchParams()

  const [subject, setSubject] = useState<StudySubject | null>(null)
  const [isLoading, setIsLoading] = useState(() => Boolean(courseId))
  const [docsDialogOpen, setDocsDialogOpen] = useState(false)
  const [aiSheetOpen, setAiSheetOpen] = useState(false)
  const [aiInitialPrompt, setAiInitialPrompt] = useState<string | null>(null)
  const [focusedStageTitle, setFocusedStageTitle] = useState<string | null>(null)

  const currentTab = searchParams.get('tab') ?? 'roadmap'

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

  function setTab(nextTab: string) {
    const params = new URLSearchParams(searchParams)
    if (nextTab === 'roadmap') params.delete('tab')
    else params.set('tab', nextTab)
    setSearchParams(params, { replace: true })
  }

  if (isLoading) {
    return (
      <DashboardShell>
        <div className="flex flex-col gap-5">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </DashboardShell>
    )
  }

  if (!subject) {
    return (
      <DashboardShell>
        <Empty className="rounded-2xl border border-dashed border-border bg-card px-6 py-12">
          <EmptyHeader>
            <EmptyTitle className="text-xl font-semibold text-foreground">
              Không tìm thấy khóa học này
            </EmptyTitle>
            <EmptyDescription>
              Khóa học có thể đã bị xóa hoặc đường dẫn không còn hợp lệ.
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
      </DashboardShell>
    )
  }

  const documents = subject.documents ?? []
  const syllabusText = subject.syllabusText ?? ''
  const totalStages = subject.stages.length
  const completedStages = subject.stages.filter((s) => s.completed).length
  const progressPercent =
    totalStages > 0 ? Math.round((completedStages / totalStages) * 100) : 0
  const daysLeft = getDaysUntilExam(subject.examDate)
  const examDateText = formatExamDate(subject.examDate)

  function handleDocumentUploaded(doc: CourseDocument) {
    setSubject((prev) =>
      prev ? { ...prev, documents: [...(prev.documents ?? []), doc] } : prev,
    )
  }

  function handleDocumentDeleted(docId: string) {
    setSubject((prev) =>
      prev
        ? {
          ...prev,
          documents: (prev.documents ?? []).filter((d) => d.id !== docId),
        }
        : prev,
    )
  }

  async function handleSyllabusBlur(text: string) {
    if (!subject || text === (subject.syllabusText ?? '')) return
    try {
      const updated = await studyService.updateSubject(subject.id, {
        syllabusText: text,
      })
      setSubject(updated)
    } catch (error) {
      toast.error(getErrMsg(error, 'Không thể lưu đề cương lúc này.'))
    }
  }

  async function handleToggleVisibility() {
    if (!subject) return
    const nextPublic = !subject.isPublic
    try {
      const updated = await studyService.updateSubject(subject.id, {
        isPublic: nextPublic,
      })
      setSubject(updated)
      toast.success(
        nextPublic
          ? 'Đã chuyển khóa học sang Công khai trên Thư viện.'
          : 'Đã chuyển khóa học sang Riêng tư.',
      )
    } catch (error) {
      toast.error(getErrMsg(error, 'Không thể cập nhật trạng thái công khai.'))
    }
  }

  async function handleToggleStage(stageId: string) {
    if (!subject) return
    const target = subject.stages.find((s) => s.id === stageId)
    if (!target) return
    try {
      setSubject(
        await studyService.toggleStage(subject.id, stageId, !target.completed),
      )
    } catch (error) {
      toast.error(getErrMsg(error, 'Không thể cập nhật trạng thái chặng.'))
    }
  }

  async function handleUpdateStageNote(stageId: string, note: string) {
    if (!subject) return
    try {
      setSubject(await studyService.updateStageNote(subject.id, stageId, note))
    } catch (error) {
      toast.error(getErrMsg(error, 'Không thể lưu ghi chú chặng.'))
    }
  }

  async function handleDeleteStage(stageId: string) {
    if (!subject) return
    try {
      setSubject(await studyService.deleteStage(subject.id, stageId))
    } catch (error) {
      toast.error(getErrMsg(error, 'Không thể xóa chặng học.'))
    }
  }

  async function handleAddStage(title: string) {
    if (!subject) return
    try {
      setSubject(await studyService.addStage(subject.id, title))
    } catch (error) {
      toast.error(getErrMsg(error, 'Không thể thêm chặng mới.'))
    }
  }

  function handleAskAiForStage(stageTitle: string) {
    setAiInitialPrompt(
      `Giải thích trọng tâm chặng “${stageTitle}” và những ý cần nhớ khi đi thi.`,
    )
    setAiSheetOpen(true)
  }

  return (
    <DashboardShell>
      <header className="flex flex-col gap-4">
        <nav
          aria-label="Đường dẫn"
          className="flex items-center gap-2 text-xs text-muted-foreground"
        >
          <Link
            to="/"
            className="inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
            Dashboard
          </Link>
          <span aria-hidden="true">/</span>
          <span className="truncate font-medium text-foreground">
            {subject.name}
          </span>
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <h1 className="text-3xl font-semibold text-foreground sm:text-4xl">
              {subject.name}
            </h1>
            {subject.goalNote ? (
              <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                {subject.goalNote}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {subject.categoryName ? (
                <Badge variant="secondary">{subject.categoryName}</Badge>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="xs"
                className="h-6 gap-1 rounded-full bg-card px-2.5 text-xs font-medium"
                onClick={() => void handleToggleVisibility()}
              >
                {subject.isPublic ? (
                  <GlobeIcon className="size-3 text-primary" aria-hidden="true" />
                ) : (
                  <LockIcon
                    className="size-3 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
                {subject.isPublic ? 'Công khai' : 'Riêng tư'}
              </Button>
              {daysLeft !== null && daysLeft >= 0 ? (
                <Badge className="bg-pillar-essay-bg text-pillar-essay-fg hover:bg-pillar-essay-bg tabular-nums">
                  <CalendarIcon className="mr-1 size-3" aria-hidden="true" />
                  {daysLeft === 0
                    ? 'Thi hôm nay'
                    : `Còn ${daysLeft} ngày (${examDateText})`}
                </Badge>
              ) : null}
              <Badge variant="secondary" className="tabular-nums">
                <FileTextIcon className="mr-1 size-3" aria-hidden="true" />
                {documents.length} tài liệu
              </Badge>
              <Badge className="bg-pillar-roadmap-bg text-pillar-roadmap-fg hover:bg-pillar-roadmap-bg tabular-nums">
                {completedStages}/{totalStages} chặng ({progressPercent}%)
              </Badge>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="auth-pressable h-11 rounded-full bg-card px-4 font-medium"
              onClick={() => setDocsDialogOpen(true)}
            >
              <FileTextIcon data-icon="inline-start" aria-hidden="true" />
              Tài liệu ({documents.length})
            </Button>

            <Button
              type="button"
              size="lg"
              className="auth-pressable h-11 rounded-full bg-pillar-quiz-fg px-5 font-medium text-primary-foreground hover:bg-pillar-quiz-fg/90"
              onClick={() => setAiSheetOpen(true)}
            >
              <SparklesIcon data-icon="inline-start" aria-hidden="true" />
              Hỏi AI trợ giảng
            </Button>
          </div>
        </div>

        <Progress
          value={progressPercent}
          aria-label={`Tiến độ hoàn thành khóa học ${subject.name}`}
        />
      </header>

      <Tabs
        value={currentTab}
        onValueChange={setTab}
        className="flex flex-col gap-5"
      >
        <TabsList className="w-full justify-start sm:w-fit">
          <TabsTrigger value="roadmap" className="gap-1.5">
            <RouteIcon className="size-4" aria-hidden="true" />
            Lộ trình học tập
          </TabsTrigger>
          <TabsTrigger value="quiz" className="gap-1.5">
            <ListChecksIcon className="size-4" aria-hidden="true" />
            Tạo Quiz AI
          </TabsTrigger>
          <TabsTrigger value="essay" className="gap-1.5">
            <PenLineIcon className="size-4" aria-hidden="true" />
            Tạo Tự luận AI
          </TabsTrigger>
        </TabsList>

        <TabsContent value="roadmap" className="flex flex-col gap-6">
          <CourseRoadmapList
            courseId={subject.id}
            stages={subject.stages}
            hasDocuments={documents.length > 0}
            onOpenDocuments={() => setDocsDialogOpen(true)}
            onToggleStage={(id) => void handleToggleStage(id)}
            onUpdateStageNote={(id, note) => void handleUpdateStageNote(id, note)}
            onDeleteStage={(id) => void handleDeleteStage(id)}
            onAddStage={(title) => void handleAddStage(title)}
            onStartQuizForStage={(title) => {
              setFocusedStageTitle(title)
              setTab('quiz')
            }}
            onStartEssayForStage={(title) => {
              setFocusedStageTitle(title)
              setTab('essay')
            }}
            onAskAiForStage={handleAskAiForStage}
          />
        </TabsContent>

        <TabsContent value="quiz">
          <CourseQuizGenerator
            key={`quiz-${focusedStageTitle ?? 'all'}`}
            courseId={subject.id}
            courseName={subject.name}
            stages={subject.stages}
            quizHistory={subject.quizHistory ?? []}
            initialStageTitle={focusedStageTitle}
          />
        </TabsContent>

        <TabsContent value="essay">
          <CourseEssayGenerator
            key={`essay-${focusedStageTitle ?? 'all'}`}
            courseId={subject.id}
            courseName={subject.name}
            stages={subject.stages}
            essayHistory={subject.essayHistory ?? []}
            initialStageTitle={focusedStageTitle}
          />
        </TabsContent>
      </Tabs>

      <CourseDocumentsDialog
        key={`${subject.id}-${syllabusText.length}`}
        open={docsDialogOpen}
        onOpenChange={setDocsDialogOpen}
        courseId={subject.id}
        courseName={subject.name}
        documents={documents}
        syllabusText={syllabusText}
        onDocumentUploaded={handleDocumentUploaded}
        onDocumentDeleted={handleDocumentDeleted}
        onSyllabusBlur={(text) => void handleSyllabusBlur(text)}
        onCourseUpdated={setSubject}
      />

      <AiTutorSheet
        key={aiInitialPrompt ?? 'default'}
        open={aiSheetOpen}
        onOpenChange={setAiSheetOpen}
        courseId={subject.id}
        courseName={subject.name}
        documents={documents}
        stages={subject.stages}
        initialPrompt={aiInitialPrompt}
      />
    </DashboardShell>
  )
}
