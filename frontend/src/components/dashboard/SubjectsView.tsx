import { PlusIcon, RouteIcon } from 'lucide-react'
import { SubjectCard } from '@/components/dashboard/SubjectCard'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import type { StudySubject } from '@/services/studyService'

interface SubjectsViewProps {
  subjects: StudySubject[]
  onDeleteSubject: (subjectId: string) => void
  onCreateSubject: () => void
}

export function SubjectsView({
  subjects,
  onDeleteSubject,
  onCreateSubject,
}: SubjectsViewProps) {
  if (subjects.length === 0) {
    return (
      <Empty className="rounded-2xl border border-dashed border-border bg-card px-6 py-12">
        <EmptyHeader>
          <EmptyMedia
            variant="icon"
            className="size-11 rounded-2xl bg-pillar-roadmap-bg text-pillar-roadmap-fg [&_svg:not([class*='size-'])]:size-5"
          >
            <RouteIcon aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle className="text-lg font-semibold text-foreground">
            Chưa có môn học nào
          </EmptyTitle>
          <EmptyDescription>
            Tạo môn học đầu tiên để bắt đầu chia chặng lộ trình và theo dõi tiến độ.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button type="button" className="auth-pressable" onClick={onCreateSubject}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Tạo môn học đầu tiên
          </Button>
        </EmptyContent>
      </Empty>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {subjects.map((subject) => (
        <SubjectCard
          key={subject.id}
          subject={subject}
          onDelete={onDeleteSubject}
        />
      ))}
    </div>
  )
}
