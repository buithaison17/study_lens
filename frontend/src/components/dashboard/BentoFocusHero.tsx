import { Link } from 'react-router-dom'
import { cn } from 'cn'
import {
  CalendarIcon,
  CheckIcon,
  ListChecksIcon,
  PlusIcon,
  SparklesIcon,
  UploadCloudIcon,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  formatExamDate,
  getDaysUntilExam,
  type StudyStage,
  type StudySubject,
} from '@/services/studyService'

interface BentoFocusHeroProps {
  hasSubjects: boolean
  nextPriority: { subject: StudySubject; stage: StudyStage } | null
  needsRoadmapCourse?: StudySubject | null
  allDone: boolean
  onCreateSubject: () => void
  onSeedSample: () => void
  onCompleteStage: (subjectId: string, stageId: string) => void
}

export function BentoFocusHero({
  hasSubjects,
  nextPriority,
  needsRoadmapCourse,
  allDone,
  onCreateSubject,
  onSeedSample,
  onCompleteStage,
}: BentoFocusHeroProps) {
  if (!hasSubjects) {
    return (
      <section
        aria-label="Bắt đầu lộ trình ôn tập"
        className="bento-hero-surface flex flex-col justify-between gap-6 rounded-2xl p-6 text-primary-foreground sm:p-8"
      >
        <div className="flex flex-col gap-3">
          <h2 className="text-3xl font-semibold leading-tight text-primary-foreground sm:text-4xl">
            Bắt đầu lộ trình ôn thi đầu tiên trong 30 giây.
          </h2>
          <p className="max-w-lg text-sm leading-relaxed text-primary-foreground/90">
            Tạo môn học, đặt ngày dự kiến thi và chia sẵn vài chặng ngắn. StudyLens sẽ
            tự động nhắc chặng ưu tiên mỗi ngày và tính chuỗi học tập cho bạn.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            size="lg"
            className="auth-pressable h-11 bg-card px-5 font-semibold text-primary hover:bg-card/90"
            onClick={onCreateSubject}
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Tạo môn học đầu tiên
          </Button>
          <Button
            type="button"
            size="lg"
            variant="ghost"
            className="auth-pressable h-11 border border-primary-foreground/30 bg-primary-foreground/10 px-4 font-medium text-primary-foreground hover:bg-primary-foreground/20 hover:text-primary-foreground"
            onClick={onSeedSample}
          >
            <SparklesIcon data-icon="inline-start" aria-hidden="true" />
            Xem thử với 1 môn mẫu
          </Button>
        </div>
      </section>
    )
  }

  if (needsRoadmapCourse) {
    return (
      <section
        aria-label="Tải tài liệu để tạo lộ trình"
        className="bento-hero-surface flex flex-col justify-between gap-6 rounded-2xl p-6 text-primary-foreground sm:p-8"
      >
        <div className="flex flex-col gap-3">
          <h2 className="text-3xl font-semibold leading-tight text-primary-foreground sm:text-4xl">
            Tải tài liệu lên để AI tạo lộ trình cho “{needsRoadmapCourse.name}”.
          </h2>
          <p className="max-w-lg text-sm leading-relaxed text-primary-foreground/90">
            Khóa học mới chưa có chặng ôn tập nào. Hãy vào khóa học và tải slide,
            giáo trình hoặc đề cương để StudyLens AI tự chia lộ trình 2 cấp cho bạn.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to={`/courses/${encodeURIComponent(needsRoadmapCourse.id)}`}
            className={cn(
              buttonVariants({ size: 'lg' }),
              'auth-pressable h-11 bg-card px-5 font-semibold text-primary hover:bg-card/90',
            )}
          >
            <UploadCloudIcon data-icon="inline-start" aria-hidden="true" />
            Vào khóa học &amp; tải tài liệu
          </Link>
          <Button
            type="button"
            size="lg"
            variant="ghost"
            className="auth-pressable h-11 border border-primary-foreground/30 bg-primary-foreground/10 px-4 font-medium text-primary-foreground hover:bg-primary-foreground/20 hover:text-primary-foreground"
            onClick={onCreateSubject}
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Thêm môn học khác
          </Button>
        </div>
      </section>
    )
  }

  if (allDone || !nextPriority) {
    return (
      <section
        aria-label="Hoàn thành toàn bộ chặng"
        className="bento-hero-surface flex flex-col justify-between gap-6 rounded-2xl p-6 text-primary-foreground sm:p-8"
      >
        <div className="flex flex-col gap-3">
          <h2 className="text-3xl font-semibold leading-tight text-primary-foreground sm:text-4xl">
            Bạn đã hoàn thành toàn bộ chặng đã lập.
          </h2>
          <p className="max-w-lg text-sm leading-relaxed text-primary-foreground/90">
            Hãy chuyển sang luyện Quiz hoặc bài tập Tự luận để củng cố sâu hơn, hoặc
            thêm môn học mới cho kỳ thi sắp tới.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/?view=subjects"
            className={cn(
              buttonVariants({ size: 'lg' }),
              'auth-pressable h-11 bg-card px-5 font-semibold text-primary hover:bg-card/90',
            )}
          >
            <ListChecksIcon data-icon="inline-start" aria-hidden="true" />
            Chọn môn ôn Quiz &amp; Tự luận
          </Link>
          <Button
            type="button"
            size="lg"
            variant="ghost"
            className="auth-pressable h-11 border border-primary-foreground/30 bg-primary-foreground/10 px-4 font-medium text-primary-foreground hover:bg-primary-foreground/20 hover:text-primary-foreground"
            onClick={onCreateSubject}
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Thêm môn học mới
          </Button>
        </div>
      </section>
    )
  }

  const { subject, stage } = nextPriority
  const completedCount = subject.stages.filter((s) => s.completed).length
  const totalCount = subject.stages.length
  const daysLeft = getDaysUntilExam(subject.examDate)
  const examDateText = formatExamDate(subject.examDate)

  return (
    <section
      aria-label="Chặng ưu tiên hôm nay"
      className="bento-hero-surface flex flex-col justify-between gap-6 rounded-2xl p-6 text-primary-foreground sm:p-8"
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="bg-primary-foreground/15 text-primary-foreground hover:bg-primary-foreground/20">
            {subject.name}
          </Badge>
          {daysLeft !== null && daysLeft >= 0 ? (
            <Badge className="bg-primary-foreground/15 text-primary-foreground hover:bg-primary-foreground/20 tabular-nums">
              <CalendarIcon className="mr-1 size-3" aria-hidden="true" />
              {daysLeft === 0
                ? 'Thi hôm nay'
                : `Còn ${daysLeft} ngày (${examDateText})`}
            </Badge>
          ) : null}
          <span className="text-xs font-medium text-primary-foreground/85 tabular-nums">
            Tiến độ môn: {completedCount}/{totalCount} chặng
          </span>
        </div>

        <h2 className="text-3xl font-semibold leading-tight text-primary-foreground sm:text-4xl">
          {stage.title}
        </h2>
        <p className="max-w-lg text-sm leading-relaxed text-primary-foreground/90">
          Hoàn thành chặng ưu tiên này để đẩy tiến độ môn {subject.name} và giữ vững
          chuỗi ngày học hôm nay.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          size="lg"
          className="auth-pressable h-11 bg-card px-5 font-semibold text-primary hover:bg-card/90"
          onClick={() => onCompleteStage(subject.id, stage.id)}
        >
          <CheckIcon data-icon="inline-start" aria-hidden="true" />
          Hoàn thành chặng này
        </Button>
        <Link
          to={`/courses/${encodeURIComponent(subject.id)}?tab=quiz`}
          className={cn(
            buttonVariants({ variant: 'ghost', size: 'lg' }),
            'auth-pressable h-11 border border-primary-foreground/30 bg-primary-foreground/10 px-4 font-medium text-primary-foreground hover:bg-primary-foreground/20 hover:text-primary-foreground',
          )}
        >
          <ListChecksIcon data-icon="inline-start" aria-hidden="true" />
          Luyện Quiz môn này
        </Link>
      </div>
    </section>
  )
}
