import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { cn } from 'cn'
import { BookOpenIcon, PlusIcon, RouteIcon, UsersIcon } from 'lucide-react'
import { toast } from 'sonner'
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
import { Skeleton } from '@/components/ui/skeleton'
import { ApiClientError } from '@/lib/apiClient'
import {
  getDaysUntilExam,
  studyService,
  type CreateSubjectInput,
  type StudyWorkspaceData,
} from '@/services/studyService'
import { useAuthStore } from '@/stores/useAuthStore'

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

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiClientError ? error.message : fallback
}

export function DashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const user = useAuthStore((s) => s.user)

  const [workspace, setWorkspace] = useState<StudyWorkspaceData>({
    subjects: [],
    activeDates: [],
  })
  const [isLoading, setIsLoading] = useState(true)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)

  const currentView = searchParams.get('view') ?? 'overview'
  const isCreateOpen = createDialogOpen || searchParams.get('create') === '1'

  useEffect(() => {
    let active = true
    studyService
      .getWorkspace()
      .then((data) => {
        if (!active) return
        setWorkspace(data)
      })
      .catch((error) => {
        if (!active) return
        toast.error(getErrorMessage(error, 'Không thể tải danh sách môn học.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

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

  const hasAnyStage = workspace.subjects.some((s) => s.stages.length > 0)
  const needsRoadmapCourse =
    hasSubjects && !hasAnyStage ? workspace.subjects[0] : null
  const allDone = hasSubjects && hasAnyStage && nextPriority === null

  async function handleCreateSubject(input: CreateSubjectInput) {
    try {
      const created = await studyService.createSubject(input)
      setWorkspace((prev) => ({
        ...prev,
        subjects: [created, ...prev.subjects],
      }))
      toast.success(`Đã tạo môn học “${created.name}”.`)
    } catch (error) {
      toast.error(getErrorMessage(error, 'Không thể tạo môn học lúc này.'))
      throw error
    }
  }

  async function handleSeedSample() {
    try {
      const created = await studyService.seedSampleSubject()
      setWorkspace((prev) => ({
        ...prev,
        subjects: [created, ...prev.subjects],
      }))
      toast.success(`Đã thêm môn học mẫu “${created.name}”.`)
    } catch (error) {
      toast.error(getErrorMessage(error, 'Không thể tạo môn học mẫu lúc này.'))
    }
  }

  async function handleDeleteSubject(subjectId: string) {
    try {
      await studyService.deleteSubject(subjectId)
      setWorkspace((prev) => ({
        ...prev,
        subjects: prev.subjects.filter((s) => s.id !== subjectId),
      }))
      toast.success('Đã xóa môn học.')
    } catch (error) {
      toast.error(getErrorMessage(error, 'Không thể xóa môn học lúc này.'))
    }
  }

  async function handleToggleStage(subjectId: string, stageId: string) {
    const targetSubject = workspace.subjects.find((s) => s.id === subjectId)
    const targetStage = targetSubject?.stages.find((st) => st.id === stageId)
    if (!targetStage) return

    try {
      const updatedCourse = await studyService.toggleStage(
        subjectId,
        stageId,
        !targetStage.completed,
      )
      const refreshed = await studyService.getWorkspace()
      setWorkspace({
        subjects: refreshed.subjects.map((s) =>
          s.id === updatedCourse.id ? updatedCourse : s,
        ),
        activeDates: refreshed.activeDates,
      })
    } catch (error) {
      toast.error(getErrorMessage(error, 'Không thể cập nhật tiến độ chặng học.'))
    }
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

      {isLoading ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Skeleton className="h-52 rounded-2xl lg:col-span-7" />
          <Skeleton className="h-52 rounded-2xl lg:col-span-5" />
          <Skeleton className="h-64 rounded-2xl lg:col-span-8" />
          <Skeleton className="h-64 rounded-2xl lg:col-span-4" />
        </div>
      ) : currentView === 'subjects' ? (
        <SubjectsView
          subjects={workspace.subjects}
          onDeleteSubject={handleDeleteSubject}
          onCreateSubject={() => setCreateDialogOpen(true)}
        />
      ) : (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <BentoFocusHero
                hasSubjects={hasSubjects}
                nextPriority={nextPriority}
                needsRoadmapCourse={needsRoadmapCourse}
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
