import { cn } from 'cn'
import { CheckIcon, FlameIcon } from 'lucide-react'
import { Separator } from '@/components/ui/separator'
import {
  calculateStreakDays,
  getLast7DaysStatus,
  getTodayIsoDate,
  type StudyWorkspaceData,
} from '@/services/studyService'

interface BentoStreakTileProps {
  workspace: StudyWorkspaceData
}

export function BentoStreakTile({ workspace }: BentoStreakTileProps) {
  const streakDays = calculateStreakDays(workspace.activeDates)
  const last7Days = getLast7DaysStatus(workspace.activeDates)
  const activeToday = workspace.activeDates.includes(getTodayIsoDate())

  const totalStages = workspace.subjects.reduce(
    (sum, s) => sum + s.stages.length,
    0,
  )
  const completedStages = workspace.subjects.reduce(
    (sum, s) => sum + s.stages.filter((st) => st.completed).length,
    0,
  )
  const totalPractice = workspace.subjects.reduce(
    (sum, s) => sum + s.quizSessions + s.essaySessions,
    0,
  )

  return (
    <section
      aria-label="Chuỗi ngày học và tổng kết"
      className="flex flex-col justify-between gap-5 rounded-2xl border border-bento-streak-border bg-bento-streak-bg p-6 text-pillar-essay-fg"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-pillar-essay-fg/85">
            Chuỗi ngày học
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-heading text-5xl font-bold leading-none text-foreground tabular-nums">
              {streakDays}
            </span>
            <span className="text-sm font-medium text-pillar-essay-fg">
              ngày liên tiếp
            </span>
          </div>
          <p className="pt-1 text-xs text-pillar-essay-fg/90">
            {activeToday
              ? 'Tuyệt vời, bạn đã giữ được chuỗi cho hôm nay.'
              : 'Hoàn thành 1 chặng hoặc 1 phiên học để thắp chuỗi hôm nay.'}
          </p>
        </div>

        <span
          className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-bento-streak-accent text-primary-foreground"
          aria-hidden="true"
        >
          <FlameIcon className="size-5" />
        </span>
      </div>

      <div
        className="grid grid-cols-7 gap-1.5"
        aria-label="Lịch sử hoạt động 7 ngày gần nhất"
      >
        {last7Days.map((day) => (
          <div
            key={day.isoDate}
            className="flex flex-col items-center gap-1.5"
          >
            <span
              className={cn(
                'flex size-8 items-center justify-center rounded-xl text-xs font-semibold',
                day.active
                  ? 'bg-bento-streak-accent text-primary-foreground'
                  : day.isToday
                    ? 'border-2 border-dashed border-bento-streak-accent bg-card text-pillar-essay-fg'
                    : 'bg-card/80 text-muted-foreground',
              )}
            >
              {day.active ? (
                <CheckIcon className="size-4" aria-hidden="true" />
              ) : (
                day.shortLabel
              )}
            </span>
            <span className="text-[11px] font-medium text-pillar-essay-fg/80">
              {day.shortLabel}
            </span>
          </div>
        ))}
      </div>

      <Separator className="bg-bento-streak-border/70" />

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="flex flex-col gap-0.5">
          <span className="text-pillar-essay-fg/80">Chặng hoàn thành</span>
          <span className="text-base font-bold text-foreground tabular-nums">
            {completedStages}/{totalStages}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-pillar-essay-fg/80">Quiz &amp; Tự luận</span>
          <span className="text-base font-bold text-foreground tabular-nums">
            {totalPractice} phiên
          </span>
        </div>
      </div>
    </section>
  )
}
