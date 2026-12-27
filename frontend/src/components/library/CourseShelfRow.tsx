import { useRef } from 'react'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { LibraryCourseCard } from '@/components/library/LibraryCourseCard'
import { Button } from '@/components/ui/button'
import type { CommunityCourse } from '@/services/libraryService'

interface CourseShelfRowProps {
  title: string
  subtitle?: string
  courses: CommunityCourse[]
  savedNames: Set<string>
  showHotBadge?: boolean
  onSaveCourse: (course: CommunityCourse) => void
  onViewAll?: () => void
}

export function CourseShelfRow({
  title,
  subtitle,
  courses,
  savedNames,
  showHotBadge = false,
  onSaveCourse,
  onViewAll,
}: CourseShelfRowProps) {
  const railRef = useRef<HTMLDivElement>(null)

  if (courses.length === 0) return null

  function scrollRail(direction: 'prev' | 'next') {
    const container = railRef.current
    if (!container) return
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    const distance = Math.max(container.clientWidth * 0.75, 320)
    container.scrollBy({
      left: direction === 'next' ? distance : -distance,
      behavior: prefersReduced ? 'auto' : 'smooth',
    })
  }

  return (
    <section aria-label={title} className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-2xl font-semibold text-foreground">{title}</h2>
          {subtitle ? (
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          {onViewAll ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-xs font-medium text-primary"
              onClick={onViewAll}
            >
              Xem tất cả
            </Button>
          ) : null}

          <div className="hidden items-center gap-1 sm:flex">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="bg-card"
              aria-label={`Cuộn dải ${title} sang trái`}
              onClick={() => scrollRail('prev')}
            >
              <ChevronLeftIcon aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="bg-card"
              aria-label={`Cuộn dải ${title} sang phải`}
              onClick={() => scrollRail('next')}
            >
              <ChevronRightIcon aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>

      <div
        ref={railRef}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2"
      >
        {courses.map((course) => (
          <LibraryCourseCard
            key={course.id}
            course={course}
            saved={savedNames.has(course.name.toLowerCase())}
            showHotBadge={showHotBadge}
            className="w-[300px] shrink-0 snap-start sm:w-[320px]"
            onSave={onSaveCourse}
          />
        ))}
      </div>
    </section>
  )
}
