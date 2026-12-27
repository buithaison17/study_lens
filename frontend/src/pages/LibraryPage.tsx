import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { cn } from 'cn'
import { BookOpenIcon, SearchIcon, XIcon } from 'lucide-react'
import { DashboardShell } from '@/components/dashboard/DashboardShell'
import { CourseShelfRow } from '@/components/library/CourseShelfRow'
import { LibraryCourseCard } from '@/components/library/LibraryCourseCard'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import { authService } from '@/services/authService'
import {
  COURSE_CATEGORIES,
  libraryService,
  toLibraryTemplate,
  type CommunityCourse,
  type CourseCategory,
} from '@/services/libraryService'
import { studyService } from '@/services/studyService'

const SUGGESTED_KEYWORDS = ['Kinh tế vi mô', 'Giải tích', 'Cấu trúc dữ liệu'] as const

export function LibraryPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const user = authService.getCurrentUser()
  const userId = user?.id ?? 'guest'

  const query = searchParams.get('q') ?? ''
  const selectedCategory = searchParams.get('category') ?? 'Tất cả'

  const [savedNames, setSavedNames] = useState<Set<string>>(() => {
    const existing = studyService.getWorkspace(userId).subjects
    return new Set(existing.map((s) => s.name.toLowerCase()))
  })

  const allCourses = libraryService.getAllCourses()
  const hotCourses = libraryService.getHotCourses()
  const newestCourses = libraryService.getNewestCourses()

  const isFiltering = query.trim().length > 0 || selectedCategory !== 'Tất cả'

  const filteredCourses = useMemo(() => {
    const q = query.trim().toLowerCase()
    return allCourses.filter((course) => {
      const matchesCategory =
        selectedCategory === 'Tất cả' || course.category === selectedCategory
      if (!matchesCategory) return false
      if (!q) return true
      return (
        course.name.toLowerCase().includes(q) ||
        course.summary.toLowerCase().includes(q) ||
        course.authorName.toLowerCase().includes(q) ||
        course.category.toLowerCase().includes(q)
      )
    })
  }, [allCourses, query, selectedCategory])

  function updateFilter(next: { q?: string; category?: string }) {
    const params = new URLSearchParams(searchParams)
    if (next.q !== undefined) {
      if (next.q) params.set('q', next.q)
      else params.delete('q')
    }
    if (next.category !== undefined) {
      if (next.category && next.category !== 'Tất cả') {
        params.set('category', next.category)
      } else {
        params.delete('category')
      }
    }
    setSearchParams(params, { replace: true })
  }

  function handleSaveCourse(course: CommunityCourse) {
    studyService.importFromTemplate(userId, toLibraryTemplate(course))
    setSavedNames((prev) => {
      const next = new Set(prev)
      next.add(course.name.toLowerCase())
      return next
    })
  }

  return (
    <DashboardShell>
      <header className="flex flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-3xl font-semibold text-foreground sm:text-4xl">
              Thư viện khóa học
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Khám phá các lộ trình đang hot và khóa học do cộng đồng sinh viên chia
              sẻ, sau đó lưu trực tiếp về Dashboard của bạn.
            </p>
          </div>

          <Link
            to="/"
            className={cn(
              buttonVariants({ variant: 'outline', size: 'sm' }),
              'auth-pressable rounded-full bg-card px-4 font-medium',
            )}
          >
            Về Dashboard
          </Link>
        </div>

        {/* Search & Category Filters */}
        <div className="flex flex-col gap-3">
          <div className="max-w-xl">
            <InputGroup className="h-11 bg-card">
              <InputGroupAddon align="inline-start">
                <SearchIcon className="size-4 text-muted-foreground" aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                type="search"
                aria-label="Tìm kiếm khóa học hoặc tác giả"
                value={query}
                placeholder="Tìm tên môn học, từ khóa hoặc tác giả…"
                className="h-full text-sm"
                onChange={(e) => updateFilter({ q: e.target.value })}
              />
              {query ? (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label="Xóa từ khóa tìm kiếm"
                    onClick={() => updateFilter({ q: '' })}
                  >
                    <XIcon aria-hidden="true" />
                  </InputGroupButton>
                </InputGroupAddon>
              ) : null}
            </InputGroup>
          </div>

          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Lọc khóa học theo nhóm ngành"
          >
            {(['Tất cả', ...COURSE_CATEGORIES] as const).map((cat) => {
              const active = selectedCategory === cat
              return (
                <Button
                  key={cat}
                  type="button"
                  size="sm"
                  variant={active ? 'default' : 'outline'}
                  className={cn(
                    'auth-pressable rounded-full px-3.5',
                    !active && 'bg-card',
                  )}
                  onClick={() => updateFilter({ category: cat })}
                >
                  {cat}
                </Button>
              )
            })}
          </div>
        </div>
      </header>

      {isFiltering ? (
        <section
          aria-label="Kết quả tìm kiếm khóa học"
          className="flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground tabular-nums">
              Tìm thấy{' '}
              <span className="font-semibold text-foreground">
                {filteredCourses.length}
              </span>{' '}
              khóa học
              {selectedCategory !== 'Tất cả' ? ` trong nhóm ${selectedCategory}` : ''}
              {query.trim() ? ` cho “${query.trim()}”` : ''}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-xs font-medium text-primary"
              onClick={() => updateFilter({ q: '', category: 'Tất cả' })}
            >
              Xóa bộ lọc
            </Button>
          </div>

          {filteredCourses.length === 0 ? (
            <Empty className="rounded-2xl border border-dashed border-border bg-card px-6 py-12">
              <EmptyHeader>
                <EmptyMedia
                  variant="icon"
                  className="size-11 rounded-2xl bg-bento-library-bg text-bento-library-fg [&_svg:not([class*='size-'])]:size-5"
                >
                  <BookOpenIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle className="text-lg font-semibold text-foreground">
                  Chưa tìm thấy khóa học phù hợp
                </EmptyTitle>
                <EmptyDescription>
                  Thử xóa bộ lọc hoặc tìm theo một trong các môn học phổ biến bên dưới.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent className="flex flex-col items-center gap-3 pt-1">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {SUGGESTED_KEYWORDS.map((kw) => (
                    <Button
                      key={kw}
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-full bg-card"
                      onClick={() => updateFilter({ q: kw, category: 'Tất cả' })}
                    >
                      {kw}
                    </Button>
                  ))}
                </div>
                <Button
                  type="button"
                  size="sm"
                  className="auth-pressable"
                  onClick={() => updateFilter({ q: '', category: 'Tất cả' })}
                >
                  Xem toàn bộ Thư viện
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCourses.map((course) => (
                <LibraryCourseCard
                  key={course.id}
                  course={course}
                  saved={savedNames.has(course.name.toLowerCase())}
                  showHotBadge={course.isHot}
                  onSave={handleSaveCourse}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="flex flex-col gap-9">
          <CourseShelfRow
            title="Đang hot nhất"
            subtitle="Các lộ trình ôn thi được nhiều sinh viên lưu về học nhất hiện nay."
            courses={hotCourses}
            savedNames={savedNames}
            showHotBadge
            onSaveCourse={handleSaveCourse}
          />

          <CourseShelfRow
            title="Mới chia sẻ từ cộng đồng"
            subtitle="Những khóa học và khung lộ trình vừa được các bạn học khác đăng tải."
            courses={newestCourses}
            savedNames={savedNames}
            onSaveCourse={handleSaveCourse}
          />

          {COURSE_CATEGORIES.map((category: CourseCategory) => (
            <CourseShelfRow
              key={category}
              title={category}
              courses={libraryService.getCoursesByCategory(category)}
              savedNames={savedNames}
              onSaveCourse={handleSaveCourse}
              onViewAll={() => updateFilter({ category })}
            />
          ))}
        </div>
      )}
    </DashboardShell>
  )
}
