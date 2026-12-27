import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { cn } from 'cn'
import { BookOpenIcon, PlusIcon, RouteIcon, UsersIcon } from 'lucide-react'
import { BentoFocusHero } from '@/components/dashboard/BentoFocusHero'
import { BentoSpacesColumn } from '@/components/dashboard/BentoSpacesColumn'
import { BentoStreakTile } from '@/components/dashboard/BentoStreakTile'
import { CreateSubjectDialog } from '@/components/dashboard/CreateSubjectDialog'
import { DashboardShell } from '@/components/dashboard/DashboardShell'
import { SubjectCard } from '@/components/dashboard/SubjectCard'
import { SubjectsView } from '@/components/dashboard/SubjectsView'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { authService } from '@/services/authService'
import {
  getDaysUntilExam,
  studyService,
  type StudyWorkspaceData,
} from '@/services/studyService'

function getTimeGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Chào buổi sáng'
  if (hour < 18) return 'Chào buổi chiều'
  return 'Chào buổi tối'
}

function getTodayFormatted(): string {
  return new Intl.DateTimeFormat('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date())
}

export function DashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const user = authService.getCurrentUser()
  const userId = user?.id ?? 'guest'

  const [workspace, setWorkspace] = useState<StudyWorkspaceData>(() =>
    studyService.getWorkspace(userId),
  )
  const [createDialogOpen, setCreateDialogOpen] = useState(false)

  const currentView = searchParams.get('view') ?? 'overview'
  const isCreateOpen = createDialogOpen || searchParams.get('create') === '1'

  function handleCreateDialogOpenChange(nextOpen: boolean) {
    setCreateDialogOpen(nextOpen)
    if (!nextOpen && searchParams.get('create') === '1') {
      const next = new URLSearchParams(searchParams)
      next.delete('create')
      setSearchParams(next, { replace: true })
    }
  }

  const hasSubjects = workspace.subjects.length > 0

  const nextPriority = (() => {
    const sorted = [...workspace.subjects].sort((a, b) => {
      const da = getDaysUntilExam(a.examDate) ?? 9999
      const db = getDaysUntilExam(b.examDate) ?? 9999
      return da - db
    })
    for (const subject of sorted) {
      const nextStage = subject.stages.find((s) => !s.completed)
      if (nextStage) {
        return { subject, stage: nextStage }
      }
    }
    return null
  })()

  const allDone = hasSubjects && nextPriority === null

  function handleCreateSubject(input: {
    name: string
    examDate?: string
    goalNote?: string
    stages: string[]
  }) {
    setWorkspace(studyService.createSubject(userId, input))
  }

  function handleSeedSample() {
    setWorkspace(studyService.seedSampleSubject(userId))
  }

  function handleDeleteSubject(subjectId: string) {
    setWorkspace(studyService.deleteSubject(userId, subjectId))
  }

  function handleToggleStage(subjectId: string, stageId: string) {
    setWorkspace(studyService.toggleStage(userId, subjectId, stageId))
  }

  const pageHeading =
    currentView === 'subjects'
      ? 'Môn học & Lộ trình'
      : `${getTimeGreeting()}${user ? `, ${user.fullName}` : ''}`

  const pageSubtitle =
    currentView === 'subjects'
      ? 'Chọn khóa học để xem lộ trình chi tiết, luyện Quiz, bài tập Tự luận và xem lại lịch sử đã làm.'
      : getTodayFormatted()

  return (
    <DashboardShell onCreateSubject={() => setCreateDialogOpen(true)}>
      {/* Compact Command Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-semibold text-foreground sm:text-4xl">
            {pageHeading}
          </h1>
          <p className="text-sm text-muted-foreground capitalize">
            {pageSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/library"
            className={cn(
              buttonVariants({ variant: 'secondary', size: 'sm' }),
              'auth-pressable h-9 rounded-full bg-bento-library-bg px-3.5 font-medium text-bento-library-fg hover:bg-bento-library-bg/80',
            )}
          >
            <BookOpenIcon data-icon="inline-start" aria-hidden="true" />
            Thư viện
          </Link>
          <Link
            to="/study-with-me"
            className={cn(
              buttonVariants({ variant: 'secondary', size: 'sm' }),
              'auth-pressable h-9 rounded-full bg-bento-focus-bg px-3.5 font-medium text-bento-focus-fg hover:bg-bento-focus-bg/80',
            )}
          >
            <UsersIcon data-icon="inline-start" aria-hidden="true" />
            Học cùng tôi
          </Link>
          <Button
            type="button"
            size="sm"
            className="auth-pressable h-9 rounded-full px-4 font-medium"
            onClick={() => setCreateDialogOpen(true)}
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Tạo môn học
          </Button>
        </div>
      </header>

      {currentView === 'subjects' ? (
        <SubjectsView
          subjects={workspace.subjects}
          onDeleteSubject={handleDeleteSubject}
          onCreateSubject={() => setCreateDialogOpen(true)}
        />
      ) : (
        <div className="flex flex-col gap-5">
          {/* Bento Row 1: Asymmetric 7 / 5 (Focus Hero + Gamified Streak) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <BentoFocusHero
                hasSubjects={hasSubjects}
                nextPriority={nextPriority}
                allDone={allDone}
                onCreateSubject={() => setCreateDialogOpen(true)}
                onSeedSample={handleSeedSample}
                onCompleteStage={handleToggleStage}
              />
            </div>
            <div className="lg:col-span-5">
              <BentoStreakTile workspace={workspace} />
            </div>
          </div>

          {/* Bento Row 2: Asymmetric 8 / 4 (Subjects Shelf + Library & Study With Me) */}
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
            <section
              aria-label="Các môn học hiện có"
              className="flex flex-col gap-3.5 lg:col-span-8"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-2xl font-semibold text-foreground">
                  Các môn học của bạn
                </h2>
                {hasSubjects ? (
                  <Link
                    to="/?view=subjects"
                    className="text-xs font-medium text-primary underline-offset-4 hover:underline"
                  >
                    Xem tất cả môn học
                  </Link>
                ) : null}
              </div>

              {!hasSubjects ? (
                <Empty className="rounded-2xl border border-dashed border-border bg-card/90 px-6 py-10">
                  <EmptyHeader>
                    <EmptyMedia
                      variant="icon"
                      className="size-11 rounded-2xl bg-pillar-roadmap-bg text-pillar-roadmap-fg [&_svg:not([class*='size-'])]:size-5"
                    >
                      <RouteIcon aria-hidden="true" />
                    </EmptyMedia>
                    <EmptyTitle className="text-lg font-semibold text-foreground">
                      Danh sách môn học đang trống
                    </EmptyTitle>
                    <EmptyDescription>
                      Tạo môn học mới hoặc lưu nhanh khung lộ trình mẫu từ Thư viện
                      ngay bên cạnh để bắt đầu theo dõi tiến độ.
                    </EmptyDescription>
                  </EmptyHeader>
                  <EmptyContent className="pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      className="auth-pressable bg-card font-medium"
                      onClick={() => setCreateDialogOpen(true)}
                    >
                      <PlusIcon data-icon="inline-start" aria-hidden="true" />
                      Thêm môn học đầu tiên
                    </Button>
                  </EmptyContent>
                </Empty>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {workspace.subjects.map((subject) => (
                    <SubjectCard
                      key={subject.id}
                      subject={subject}
                      onDelete={handleDeleteSubject}
                    />
                  ))}
                </div>
              )}
            </section>

            <div className="lg:col-span-4">
              <BentoSpacesColumn />
            </div>
          </div>
        </div>
      )}

      <CreateSubjectDialog
        open={isCreateOpen}
        onOpenChange={handleCreateDialogOpenChange}
        onSubmit={handleCreateSubject}
      />
    </DashboardShell>
  )
}
