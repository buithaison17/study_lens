import { useEffect, useState, type FormEvent } from 'react'
import { GlobeIcon, LockIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { ApiClientError } from '@/lib/apiClient'
import {
  categoryService,
  type CategoryItem,
} from '@/services/categoryService'
import type { CreateSubjectInput } from '@/services/studyService'

interface CreateSubjectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (input: CreateSubjectInput) => Promise<void>
}

export function CreateSubjectDialog({
  open,
  onOpenChange,
  onSubmit,
}: CreateSubjectDialogProps) {
  const [categories, setCategories] = useState<CategoryItem[]>([])
  const [categoriesLoading, setCategoriesLoading] = useState(false)
  const [categoriesError, setCategoriesError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)

  const [name, setName] = useState('')
  const [categoryId, setCategoryId] = useState<string>('')
  const [isPublic, setIsPublic] = useState(false)
  const [nameError, setNameError] = useState<string | undefined>(undefined)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    let active = true
    const load = async () => {
      setCategoriesLoading(true)
      setCategoriesError(null)
      try {
        const list = await categoryService.listCategories(reloadTick > 0)
        if (!active) return
        setCategories(list)
        setCategoryId((prev) => {
          if (prev && list.some((c) => c.id === prev)) return prev
          return list.find((c) => c.slug === 'khac')?.id ?? list[0]?.id ?? ''
        })
      } catch (error) {
        if (!active) return
        setCategoriesError(
          error instanceof ApiClientError
            ? error.message
            : 'Không thể tải danh sách danh mục từ máy chủ.',
        )
      } finally {
        if (active) setCategoriesLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [open, reloadTick])

  const selectedCategoryName = categoriesLoading
    ? 'Đang tải danh mục…'
    : (categories.find((c) => c.id === categoryId)?.name ?? 'Chọn danh mục')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim()) {
      setNameError('Vui lòng nhập tên môn học (ví dụ: Kinh tế vi mô).')
      return
    }

    setIsSubmitting(true)
    try {
      await onSubmit({
        name: name.trim(),
        categoryId: categoryId || undefined,
        isPublic,
        stages: [],
      })
      setName('')
      setIsPublic(false)
      setNameError(undefined)
      onOpenChange(false)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isSubmitting) setNameError(undefined)
        if (!isSubmitting) onOpenChange(nextOpen)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl">
            Tạo môn học mới
          </DialogTitle>
          <DialogDescription>
            Nhập tên môn học, chọn danh mục và thiết lập quyền hiển thị — bạn có thể
            tải tài liệu để AI tạo lộ trình ngay bên trong.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
          <FieldGroup className="gap-4">
            <Field data-invalid={Boolean(nameError) || undefined}>
              <FieldLabel htmlFor="subject-name">Tên môn học</FieldLabel>
              <Input
                id="subject-name"
                name="subjectName"
                value={name}
                disabled={isSubmitting}
                placeholder="Kinh tế vi mô, Giải tích 1…"
                aria-invalid={Boolean(nameError) || undefined}
                aria-describedby={nameError ? 'subject-name-error' : undefined}
                className="h-10 bg-card px-3"
                onChange={(e) => {
                  setName(e.target.value)
                  if (nameError) setNameError(undefined)
                }}
              />
              {nameError ? (
                <FieldError id="subject-name-error">{nameError}</FieldError>
              ) : null}
            </Field>

            <Field data-invalid={Boolean(categoriesError) || undefined}>
              <div className="flex items-center justify-between gap-2">
                <FieldLabel htmlFor="subject-category">Danh mục</FieldLabel>
                {categoriesError ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="h-auto p-0 text-xs text-primary"
                    onClick={() => setReloadTick((t) => t + 1)}
                  >
                    Tải lại
                  </Button>
                ) : null}
              </div>
              <Select
                value={categoryId}
                onValueChange={(val) => {
                  if (val) setCategoryId(val)
                }}
                disabled={
                  isSubmitting || categoriesLoading || categories.length === 0
                }
              >
                <SelectTrigger
                  id="subject-category"
                  className="h-10 w-full bg-card px-3"
                >
                  <SelectValue>{selectedCategoryName}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {categoriesError ? (
                <FieldError>{categoriesError}</FieldError>
              ) : null}
            </Field>

            <Field>
              <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted/30 px-3.5 py-3">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <div className="flex items-center gap-1.5">
                    {isPublic ? (
                      <GlobeIcon
                        className="size-3.5 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                    ) : (
                      <LockIcon
                        className="size-3.5 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    )}
                    <FieldLabel
                      htmlFor="subject-visibility"
                      className="cursor-pointer font-medium"
                    >
                      {isPublic ? 'Công khai trên Thư viện' : 'Riêng tư'}
                    </FieldLabel>
                  </div>
                  <FieldDescription className="text-xs">
                    {isPublic
                      ? 'Mọi người có thể thấy và lưu lộ trình này về học.'
                      : 'Chỉ mình bạn nhìn thấy môn học và tài liệu bên trong.'}
                  </FieldDescription>
                </div>

                <Switch
                  id="subject-visibility"
                  checked={isPublic}
                  disabled={isSubmitting}
                  aria-label="Bật chế độ công khai môn học"
                  onCheckedChange={(checked) => setIsPublic(Boolean(checked))}
                />
              </div>
            </Field>
          </FieldGroup>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || categoriesLoading}
              className="auth-pressable font-medium"
            >
              {isSubmitting ? <Spinner data-icon="inline-start" /> : null}
              {isSubmitting ? 'Đang tạo…' : 'Tạo môn học'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
