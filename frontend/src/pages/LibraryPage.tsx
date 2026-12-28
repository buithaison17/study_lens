import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { cn } from 'cn'
import { BookOpenIcon, SearchIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'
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
import { Skeleton } from '@/components/ui/skeleton'
import { ApiClientError } from '@/lib/apiClient'
import {
  categoryService,
  type CategoryItem,
} from '@/services/categoryService'
import {
  libraryService,
  type CommunityCourse,
} from '@/services/libraryService'
import { studyService } from '@/services/studyService'

const SUGGESTED_KEYWORDS = ['Kinh tế vi mô', 'Giải tích', 'Cấu trúc dữ liệu'] as const

export function LibraryPage() {
  const [searchParams, setSearchParams] = useSearchParams()

  const query = searchParams.get('q') ?? ''
  const selectedCategory = searchParams.get('category') ?? 'Tất cả'

  const [categories, setCategories] = useState<CategoryItem[]>([])
  const [allCourses, setAllCourses] = useState<CommunityCourse[]>([])
  const [savedNames, setSavedNames] = useState<Set<string>>(() => new Set())
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let active = true
    Promise.all([
      categoryService.listCategories(),
      libraryService.listPublicCourses(),
      studyService.getWorkspace().catch(() => ({ subjects: [], activeDates: [] })),
    ])
      .then(([cats, publicCourses, workspace]) => {
        if (!active) return
        setCategories(cats)
        setAllCourses(publicCourses)
        setSavedNames(
          new Set(workspace.subjects.map((s) => s.name.toLowerCase())),
        )
      })
      .catch((error) => {
        if (!active) return
        toast.error(
          error instanceof ApiClientError
            ? error.message
            : 'Không thể tải danh sách khóa học công khai.',
        )
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const hotCourses = useMemo(
    () =>
      [...allCourses]
        .sort((a, b) => b.learnersCount - a.learnersCount)
        .slice(0, 8),
    [allCourses],
  )
  const newestCourses = useMemo(
    () =>
      [...allCourses]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 8),
    [allCourses],
  )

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

  async function handleSaveCourse(course: CommunityCourse) {
    try {
      await libraryService.cloneCourse(course.id)
      setSavedNames((prev) => {
        const next = new Set(prev)
        next.add(course.name.toLowerCase())
        return next
      })
      setAllCourses((prev) =>
        prev.map((c) =>
          c.id === course.id ? { ...c, learnersCount: c.learnersCount + 1 } : c,
        ),
      )
      toast.success(`Đã lưu “${course.name}” về Dashboard của bạn.`)
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : 'Không thể lưu khóa học lúc này.',
      )
    }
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
              Khám phá các lộ trình công khai do cộng đồng sinh viên chia sẻ, sau
              đó lưu trực tiếp về Dashboard của bạn.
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

        <div className="flex flex-col gap-3">
          <div className="max-w-xl">
            <InputGroup className="h-11 bg-card">
              <InputGroupAddon align="inline-start">
                <SearchIcon
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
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
            aria-label="Lọc khóa học theo danh mục"
          >
            {['Tất cả', ...categories.map((c) => c.name)].map((cat) => {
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

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
        </div>
      ) : allCourses.length === 0 ? (
        <Empty className="rounded-2xl border border-dashed border-border bg-card/90 px-6 py-12">
          <EmptyHeader>
            <EmptyMedia
              variant="icon"
              className="size-11 rounded-2xl bg-bento-library-bg text-bento-library-fg [&_svg:not([class*='size-'])]:size-5"
            >
              <BookOpenIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle className="text-lg font-semibold text-foreground">
              Chưa có khóa học công khai nào
            </EmptyTitle>
            <EmptyDescription>
              Hãy tạo một môn học trên Dashboard và bật chế độ “Công khai” để chia
              sẻ lộ trình đầu tiên lên Thư viện cộng đồng.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link
              to="/?create=1"
              className={cn(
                buttonVariants({ variant: 'default', size: 'sm' }),
                'auth-pressable font-medium',
              )}
            >
              Tạo khóa học công khai đầu tiên
            </Link>
          </EmptyContent>
        </Empty>
      ) : isFiltering ? (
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
            <Empty className="rounded-2xl border border-dashed border-border bg-card/90 px-6 py-12">
              <EmptyHeader>
                <EmptyMedia
                  variant="icon"
                  className="size-11 rounded-2xl bg-bento-library-bg text-bento-library-fg [&_svg:not([class*='size-'])]:size-5"
                >
                  <BookOpenIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle className="text-lg font-semibold text-foreground">
                  Không tìm thấy khóa học phù hợp
                </EmptyTitle>
                <EmptyDescription>
                  Thử đổi từ khóa khác hoặc chọn một gợi ý nhanh bên dưới.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent className="flex flex-wrap items-center justify-center gap-2 pt-2">
                {SUGGESTED_KEYWORDS.map((kw) => (
                  <Button
                    key={kw}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-full bg-card text-xs"
                    onClick={() => updateFilter({ q: kw, category: 'Tất cả' })}
                  >
                    {kw}
                  </Button>
                ))}
              </EmptyContent>
            </Empty>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCourses.map((course) => (
                <LibraryCourseCard
                  key={course.id}
                  course={course}
                  saved={savedNames.has(course.name.toLowerCase())}
                  onSave={(c) => void handleSaveCourse(c)}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="flex flex-col gap-8">
          <CourseShelfRow
            title="Khóa học nổi bật"
            subtitle="Các lộ trình công khai có nhiều người lưu về học nhất."
            courses={hotCourses}
            savedNames={savedNames}
            showHotBadge
            onSaveCourse={(c) => void handleSaveCourse(c)}
          />
          <CourseShelfRow
            title="Mới chia sẻ gần đây"
            subtitle="Những khóa học cộng đồng vừa được công khai trên StudyLens."
            courses={newestCourses}
            savedNames={savedNames}
            onSaveCourse={(c) => void handleSaveCourse(c)}
          />
        </div>
      )}
    </DashboardShell>
  )
}
