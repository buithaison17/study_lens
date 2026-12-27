import { Link } from 'react-router-dom'
import { cn } from 'cn'
import { BookOpenIcon, ClockIcon, UsersIcon } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { LIBRARY_TEMPLATES } from '@/services/studyService'

export function BentoSpacesColumn() {
  return (
    <aside
      aria-label="Không gian Thư viện và Học cùng tôi"
      className="flex flex-col gap-4"
    >
      <div className="bento-tile-hover flex flex-col justify-between gap-4 rounded-2xl border border-pillar-quiz-fg/15 bg-bento-library-bg p-5 text-bento-library-fg">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-semibold text-bento-library-fg">
              Thư viện học liệu
            </h2>
            <p className="text-xs leading-relaxed text-bento-library-fg/85">
              Lưu nhanh khung lộ trình mẫu có sẵn về Dashboard để đỡ mất công nhập tay.
            </p>
          </div>
          <span
            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-pillar-quiz-fg text-primary-foreground"
            aria-hidden="true"
          >
            <BookOpenIcon className="size-5" />
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {LIBRARY_TEMPLATES.map((tpl) => (
            <span
              key={tpl.id}
              className="rounded-full bg-card/85 px-2.5 py-1 text-[11px] font-medium text-bento-library-fg"
            >
              {tpl.name}
            </span>
          ))}
        </div>

        <Link
          to="/library"
          className={cn(
            buttonVariants({ size: 'sm' }),
            'auth-pressable w-full bg-pillar-quiz-fg font-medium text-primary-foreground hover:bg-pillar-quiz-fg/90',
          )}
        >
          Mở Thư viện
        </Link>
      </div>

      <div className="bento-tile-hover flex flex-col justify-between gap-4 rounded-2xl border border-bento-focus-fg/15 bg-bento-focus-bg p-5 text-bento-focus-fg">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-semibold text-bento-focus-fg">
              Học cùng tôi
            </h2>
            <p className="text-xs leading-relaxed text-bento-focus-fg/85">
              Vào phòng học nhóm nhiều người kiểu Google Meet, bật cam/mic và giữ
              nhịp tập trung theo đồng hồ Pomodoro chung.
            </p>
          </div>
          <span
            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground"
            aria-hidden="true"
          >
            <UsersIcon className="size-5" />
          </span>
        </div>

        <div className="flex items-center justify-between rounded-xl bg-card/85 px-3.5 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-bento-focus-fg">
            <ClockIcon className="size-3.5" aria-hidden="true" />
            Phiên tiêu chuẩn
          </span>
          <span className="font-semibold text-foreground tabular-nums">
            25 phút học / 5 phút nghỉ
          </span>
        </div>

        <Link
          to="/study-with-me"
          className={cn(
            buttonVariants({ size: 'sm' }),
            'auth-pressable w-full font-medium',
          )}
        >
          Vào phòng Học cùng tôi
        </Link>
      </div>
    </aside>
  )
}
