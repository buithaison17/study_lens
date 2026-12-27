import { CheckCircle2Icon, ListChecksIcon, PenLineIcon, RouteIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'

const STUDY_STAGES = [
  {
    step: '01',
    title: 'Lộ trình học theo chặng',
    detail: 'Chia nhỏ học phần theo mức độ ưu tiên để luôn biết hôm nay cần ôn phần nào trước.',
    badge: 'Đang theo dõi',
    badgeVariant: 'secondary' as const,
    icon: RouteIcon,
  },
  {
    step: '02',
    title: 'Ôn luyện nhanh bằng Quiz',
    detail: 'Củng cố khái niệm cốt lõi bằng câu hỏi trắc nghiệm ngắn và nhắc lại phần hay nhầm.',
    badge: '12 câu / chặng',
    badgeVariant: 'outline' as const,
    icon: ListChecksIcon,
  },
  {
    step: '03',
    title: 'Bài tập tự luận rèn hiểu sâu',
    detail: 'Luyện lập luận mạch lạc theo dàn ý gợi mở và tự đối chiếu các ý trọng tâm.',
    badge: 'Tự kiểm ý chính',
    badgeVariant: 'outline' as const,
    icon: PenLineIcon,
  },
] as const

export function StudyLensPreview() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h2 className="text-3xl font-semibold leading-tight text-foreground">
          Ôn tập có thứ tự, luyện chắc từng chặng kiến thức.
        </h2>
        <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
          StudyLens kết nối lộ trình ôn thi cụ thể với hai hình thức luyện tập bổ trợ:
          trắc nghiệm để nhớ nhanh và tự luận để hiểu sâu.
        </p>
      </div>

      <section
        aria-label="Minh họa cấu trúc ôn tập trên StudyLens"
        className="flex flex-col rounded-xl border border-border bg-card p-6"
      >
        <div className="flex items-center justify-between gap-3 pb-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-foreground">
              Cấu trúc một phiên ôn tập mẫu
            </span>
            <span className="text-xs text-muted-foreground">
              Ví dụ: Kinh tế vi mô · Chương 3 — Cung, cầu &amp; cân bằng thị trường
            </span>
          </div>
          <Badge className="bg-accent text-accent-foreground hover:bg-accent">
            3 bước nối tiếp
          </Badge>
        </div>

        <Separator />

        <ol className="flex flex-col divide-y divide-border pt-2">
          {STUDY_STAGES.map((stage) => {
            const Icon = stage.icon
            return (
              <li
                key={stage.step}
                className="flex items-start gap-3.5 py-4 first:pt-3 last:pb-1"
              >
                <span
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground"
                  aria-hidden="true"
                >
                  <Icon className="size-4" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      <span className="mr-1.5 font-medium text-primary tabular-nums">
                        {stage.step}.
                      </span>
                      {stage.title}
                    </span>
                    <Badge variant={stage.badgeVariant} className="tabular-nums">
                      {stage.badge}
                    </Badge>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {stage.detail}
                  </p>
                </div>
              </li>
            )
          })}
        </ol>

        <Separator className="my-4" />

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <CheckCircle2Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span>
            Đăng nhập để quay lại đúng chặng học gần nhất trên Dashboard của bạn.
          </span>
        </div>
      </section>
    </div>
  )
}
