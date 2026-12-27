import { useState, type FormEvent } from 'react'
import { PlusIcon, XIcon } from 'lucide-react'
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

interface CreateSubjectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (input: {
    name: string
    examDate?: string
    goalNote?: string
    stages: string[]
  }) => void
}

const DEFAULT_STAGES = ['', '', '']

export function CreateSubjectDialog({
  open,
  onOpenChange,
  onSubmit,
}: CreateSubjectDialogProps) {
  const [name, setName] = useState('')
  const [examDate, setExamDate] = useState('')
  const [goalNote, setGoalNote] = useState('')
  const [stages, setStages] = useState<string[]>(DEFAULT_STAGES)
  const [nameError, setNameError] = useState<string | undefined>(undefined)

  function resetForm() {
    setName('')
    setExamDate('')
    setGoalNote('')
    setStages(DEFAULT_STAGES)
    setNameError(undefined)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim()) {
      setNameError('Vui lòng nhập tên môn học (ví dụ: Kinh tế vi mô).')
      return
    }

    onSubmit({
      name: name.trim(),
      examDate: examDate || undefined,
      goalNote: goalNote.trim() || undefined,
      stages: stages.map((s) => s.trim()).filter(Boolean),
    })
    resetForm()
    onOpenChange(false)
  }

  function updateStage(index: number, value: string) {
    setStages((prev) => prev.map((item, idx) => (idx === index ? value : item)))
  }

  function removeStage(index: number) {
    setStages((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev))
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setNameError(undefined)
        onOpenChange(nextOpen)
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl">
            Tạo môn học &amp; lộ trình mới
          </DialogTitle>
          <DialogDescription>
            Nhập tên môn học, ngày dự kiến thi và chia sẵn vài chặng ôn tập ưu tiên.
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

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="subject-exam-date">Ngày dự kiến thi</FieldLabel>
                <Input
                  id="subject-exam-date"
                  name="examDate"
                  type="date"
                  value={examDate}
                  className="h-10 bg-card px-3"
                  onChange={(e) => setExamDate(e.target.value)}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="subject-goal">Mục tiêu ngắn</FieldLabel>
                <Input
                  id="subject-goal"
                  name="goalNote"
                  value={goalNote}
                  placeholder="Ôn chắc chương 1 đến chương 4…"
                  className="h-10 bg-card px-3"
                  onChange={(e) => setGoalNote(e.target.value)}
                />
              </Field>
            </div>

            <Field>
              <div className="flex items-center justify-between gap-2">
                <FieldLabel>Các chặng lộ trình</FieldLabel>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => setStages((prev) => [...prev, ''])}
                >
                  <PlusIcon data-icon="inline-start" aria-hidden="true" />
                  Thêm chặng
                </Button>
              </div>
              <FieldDescription>
                Để trống nếu muốn tạo mặc định 1 chặng tổng quan trước.
              </FieldDescription>

              <div className="flex flex-col gap-2 pt-1">
                {stages.map((stage, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <span className="w-6 shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
                      0{index + 1}.
                    </span>
                    <Input
                      aria-label={`Tên chặng ${index + 1}`}
                      value={stage}
                      placeholder={
                        index === 0
                          ? 'Chặng 1: Hệ thống khái niệm cốt lõi…'
                          : index === 1
                            ? 'Chặng 2: Luyện Quiz các phần hay nhầm…'
                            : `Chặng ${index + 1}: Nội dung cần ôn…`
                      }
                      className="h-9 bg-card px-3"
                      onChange={(e) => updateStage(index, e.target.value)}
                    />
                    {stages.length > 1 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Xóa chặng ${index + 1}`}
                        onClick={() => removeStage(index)}
                      >
                        <XIcon aria-hidden="true" />
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            </Field>
          </FieldGroup>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Hủy
            </Button>
            <Button type="submit" className="auth-pressable font-medium">
              Tạo môn học
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
