import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { cn } from 'cn'
import {
  ArrowLeftIcon,
  CalendarIcon,
  FileTextIcon,
  ListChecksIcon,
  PenLineIcon,
  RouteIcon,
  SparklesIcon,
} from 'lucide-react'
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { authService } from '@/services/authService'
import type { GeneratedStageDraft } from '@/services/courseAiService'
import {
  formatExamDate,
  getDaysUntilExam,
  studyService,
  type CourseDocument,
  type StudyWorkspaceData,
} from '@/services/studyService'

export function CourseDetailPage() {
  const { courseId } = useParams<{ courseId: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const user = authService.getCurrentUser()
  const userId = user?.id ?? 'guest'

  const [workspace, setWorkspace] = useState<StudyWorkspaceData>(() =>
    studyService.getWorkspace(userId),
  )
  const [docsDialogOpen, setDocsDialogOpen] = useState(false)
  const [aiSheetOpen, setAiSheetOpen] = useState(false)
  const [aiInitialPrompt, setAiInitialPrompt] = useState<string | null>(null)
  const [focusedStageTitle, setFocusedStageTitle] = useState<string | null>(null)

  const currentTab = searchParams.get('tab') ?? 'roadmap'
  const subject = workspace.subjects.find((s) => s.id === courseId)

  function setTab(nextTab: string) {
    const params = new URLSearchParams(searchParams)
    if (nextTab === 'roadmap') params.delete('tab')
    else params.set('tab', nextTab)
    setSearchParams(params, { replace: true })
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

  function handleAddDocuments(docs: Omit<CourseDocument, 'id' | 'uploadedAt'>[]) {
    if (!subject) return
    setWorkspace(studyService.addDocuments(userId, subject.id, docs))
  }

  function handleRemoveDocument(docId: string) {
    if (!subject) return
    setWorkspace(studyService.removeDocument(userId, subject.id, docId))
  }

  function handleSyllabusChange(text: string) {
    if (!subject) return
    setWorkspace(studyService.saveSyllabusText(userId, subject.id, text))
  }

  function handleApplyStages(
    stages: GeneratedStageDraft[],
    mode: 'replace' | 'append',
  ) {
    if (!subject) return
    setWorkspace(
      studyService.applyGeneratedStages(userId, subject.id, stages, mode),
    )
  }

  function handleToggleStage(stageId: string) {
    if (!subject) return
    setWorkspace(studyService.toggleStage(userId, subject.id, stageId))
  }

  function handleUpdateStageNote(stageId: string, note: string) {
    if (!subject) return
    setWorkspace(studyService.updateStageNote(userId, subject.id, stageId, note))
  }

  function handleDeleteStage(stageId: string) {
    if (!subject) return
    setWorkspace(studyService.deleteStage(userId, subject.id, stageId))
  }

  function handleAddStage(title: string) {
    if (!subject) return
    setWorkspace(studyService.addStage(userId, subject.id, title))
  }

  function handleAskAiForStage(stageTitle: string) {
    setAiInitialPrompt(`Giải thích trọng tâm chặng “${stageTitle}” và những ý cần nhớ khi đi thi.`)
    setAiSheetOpen(true)
  }

  return (
    <DashboardShell>
      {/* Course Header */}
      <header className="flex flex-col gap-4">
        <nav aria-label="Đường dẫn" className="flex items-center gap-2 text-xs text-muted-foreground">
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

      {/* Center Workspace Tabs */}
      <Tabs value={currentTab} onValueChange={setTab} className="flex flex-col gap-5">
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
            onToggleStage={handleToggleStage}
            onUpdateStageNote={handleUpdateStageNote}
            onDeleteStage={handleDeleteStage}
            onAddStage={handleAddStage}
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

      {/* Documents Management Modal */}
      <CourseDocumentsDialog
        open={docsDialogOpen}
        onOpenChange={setDocsDialogOpen}
        courseName={subject.name}
        documents={documents}
        syllabusText={syllabusText}
        onAddDocuments={handleAddDocuments}
        onRemoveDocument={handleRemoveDocument}
        onSyllabusChange={handleSyllabusChange}
        onApplyStages={handleApplyStages}
      />

      {/* Right Slide-Over AI Tutor Sheet */}
      <AiTutorSheet
        key={aiInitialPrompt ?? 'default'}
        open={aiSheetOpen}
        onOpenChange={setAiSheetOpen}
        courseName={subject.name}
        documents={documents}
        stages={subject.stages}
        initialPrompt={aiInitialPrompt}
      />
    </DashboardShell>
  )
}
