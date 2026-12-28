import { useRef, useState, type DragEvent } from 'react'
import { cn } from 'cn'
import {
  CheckCircle2Icon,
  DownloadIcon,
  FileTextIcon,
  SparklesIcon,
  Trash2Icon,
  UploadCloudIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { ApiClientError } from '@/lib/apiClient'
import {
  courseAiService,
  type RoadmapProgressEvent,
} from '@/services/courseAiService'
import {
  studyService,
  type CourseDocument,
  type StudySubject,
} from '@/services/studyService'

interface CourseDocumentsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  courseId: string
  courseName: string
  documents: CourseDocument[]
  syllabusText: string
  onDocumentUploaded: (doc: CourseDocument) => void
  onDocumentDeleted: (docId: string) => void
  onSyllabusBlur: (text: string) => void
  onCourseUpdated: (course: StudySubject) => void
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatUploadDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(iso))
  } catch {
    return ''
  }
}

export function CourseDocumentsDialog({
  open,
  onOpenChange,
  courseId,
  courseName,
  documents,
  syllabusText,
  onDocumentUploaded,
  onDocumentDeleted,
  onSyllabusBlur,
  onCourseUpdated,
}: CourseDocumentsDialogProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [localSyllabus, setLocalSyllabus] = useState(syllabusText)
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<{
    percent: number
    label: string
  } | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [roadmapProgress, setRoadmapProgress] =
    useState<RoadmapProgressEvent | null>(null)
  const [pendingDeleteDoc, setPendingDeleteDoc] =
    useState<CourseDocument | null>(null)
  const [appliedNotice, setAppliedNotice] = useState<string | null>(null)

  const canGenerate = documents.length > 0
  const isBusy = isUploading || isGenerating

  function handleDialogOpenChange(nextOpen: boolean) {
    if (!nextOpen && isBusy) return
    onOpenChange(nextOpen)
  }

  async function handleFileList(fileList: FileList | null) {
    if (!fileList || fileList.length === 0 || isBusy) return
    const files = Array.from(fileList)
    setIsUploading(true)
    setAppliedNotice(null)
    setUploadProgress({
      percent: 0,
      label: `Đang tải lên “${files[0].name}” (1/${files.length})…`,
    })

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        const stepLabel = `(${i + 1}/${files.length})`
        const uploaded = await studyService.uploadDocument(
          courseId,
          file,
          (filePct) => {
            const isExtracting = filePct >= 100
            const sliceFraction = isExtracting ? 0.92 : (filePct / 100) * 0.9
            const overallPct = Math.min(
              99,
              Math.round(((i + sliceFraction) / files.length) * 100),
            )
            setUploadProgress({
              percent: overallPct,
              label: isExtracting
                ? `Đang trích xuất nội dung “${file.name}” ${stepLabel}…`
                : `Đang tải lên “${file.name}” ${stepLabel}…`,
            })
          },
        )
        onDocumentUploaded(uploaded)
        setUploadProgress({
          percent: Math.round(((i + 1) / files.length) * 100),
          label: `Đã hoàn tất “${file.name}” ${stepLabel}`,
        })
      }
      toast.success(`Đã tải lên ${files.length} tài liệu thành công.`)
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : 'Không thể tải tệp lên máy chủ.',
      )
    } finally {
      setIsUploading(false)
      setUploadProgress(null)
    }
  }

  async function handleDownloadDocument(doc: CourseDocument) {
    try {
      await studyService.downloadDocument(courseId, doc.id, doc.name)
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : 'Không thể tải tệp xuống lúc này.',
      )
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDeleteDoc) return
    const target = pendingDeleteDoc
    setPendingDeleteDoc(null)
    try {
      await studyService.deleteDocument(courseId, target.id)
      onDocumentDeleted(target.id)
      toast.success(`Đã xóa tài liệu “${target.name}”.`)
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : 'Không thể xóa tài liệu lúc này.',
      )
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
    void handleFileList(event.dataTransfer.files)
  }

  async function handleGenerateRoadmap(replaceExisting: boolean) {
    if (!canGenerate || isBusy) return
    setIsGenerating(true)
    setAppliedNotice(null)
    setRoadmapProgress({
      percent: 2,
      phase: 'init',
      message: 'Đang kết nối tới hệ thống AI…',
      completedSteps: 0,
      totalSteps: 1,
    })
    try {
      const result = await courseAiService.generateRoadmapStream(
        {
          courseId,
          syllabusText: localSyllabus.trim() || undefined,
          replaceExisting,
        },
        (evt) => setRoadmapProgress(evt),
      )
      onCourseUpdated(result.course)
      setAppliedNotice(result.summary)
      toast.success('AI đã tạo xong lộ trình học chi tiết!')
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : 'Không thể tạo lộ trình bằng AI lúc này.',
      )
    } finally {
      setIsGenerating(false)
      setRoadmapProgress(null)
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleDialogOpenChange}>
        <DialogContent className="max-h-[88dvh] overflow-y-auto overscroll-contain sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl">
              Tài liệu khóa học ({documents.length})
            </DialogTitle>
            <DialogDescription>
              Xem các tài liệu đang có, tải xuống, xóa hoặc tải thêm tệp (PDF, DOCX,
              PPTX, TXT, MD — tối đa 15MB) để AI phân tích và tạo lộ trình cho môn{' '}
              {courseName}.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">
                  Tài liệu đang có
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {documents.length} tệp
                </span>
              </div>

              {documents.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border bg-muted/30 px-4 py-4 text-center text-xs text-muted-foreground">
                  Chưa có tài liệu nào được tải lên. Hãy kéo thả hoặc chọn tệp ở bên
                  dưới.
                </p>
              ) : (
                <ul
                  aria-label="Danh sách tài liệu đang có"
                  className="flex flex-col gap-2"
                >
                  {documents.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border bg-background/70 px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span
                          className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-pillar-roadmap-bg/70 text-pillar-roadmap-fg"
                          aria-hidden="true"
                        >
                          <FileTextIcon className="size-4" />
                        </span>
                        <div className="flex min-w-0 flex-col">
                          <span className="truncate text-sm font-medium text-foreground">
                            {doc.name}
                          </span>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {formatBytes(doc.sizeBytes)}
                            {doc.uploadedAt
                              ? ` — ${formatUploadDate(doc.uploadedAt)}`
                              : ''}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isBusy}
                          aria-label={`Tải xuống ${doc.name}`}
                          className="text-xs text-primary hover:bg-pillar-roadmap-bg/50 hover:text-primary"
                          onClick={() => void handleDownloadDocument(doc)}
                        >
                          <DownloadIcon data-icon="inline-start" aria-hidden="true" />
                          Tải xuống
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={isBusy}
                          aria-label={`Xóa ${doc.name}`}
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => setPendingDeleteDoc(doc)}
                        >
                          <Trash2Icon aria-hidden="true" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <Separator />

            <div
              onDragOver={(e) => {
                e.preventDefault()
                if (!isBusy) setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={cn(
                'flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors',
                isDragging
                  ? 'border-primary bg-pillar-roadmap-bg/40'
                  : 'border-border bg-muted/40 hover:bg-muted/70',
              )}
            >
              <UploadCloudIcon
                className="size-5 text-pillar-roadmap-fg"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-foreground">
                Kéo thả tệp vào đây hoặc bấm để tải thêm tài liệu
              </p>
              <p className="text-xs text-muted-foreground">
                Hỗ trợ PDF, DOCX, PPTX, TXT, Markdown (tối đa 15MB/tệp)
              </p>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.docx,.pptx,.txt,.md"
                className="sr-only"
                aria-label="Chọn tệp tài liệu để tải lên"
                onChange={(e) => {
                  void handleFileList(e.target.files)
                  e.target.value = ''
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
                className="auth-pressable mt-1 bg-card font-medium"
                onClick={() => fileInputRef.current?.click()}
              >
                {isUploading ? <Spinner data-icon="inline-start" /> : null}
                {isUploading ? 'Đang tải tệp lên…' : 'Chọn tệp từ máy'}
              </Button>
            </div>

            {uploadProgress ? (
              <div
                aria-live="polite"
                className="rounded-xl border border-border bg-muted/40 px-4 py-3"
              >
                <Progress value={uploadProgress.percent} className="gap-2">
                  <ProgressLabel className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">
                    {uploadProgress.label}
                  </ProgressLabel>
                  <ProgressValue className="text-xs font-semibold text-primary">
                    {(_formatted, value) => `${value ?? 0}%`}
                  </ProgressValue>
                </Progress>
              </div>
            ) : null}

            <Field>
              <FieldLabel htmlFor="dialog-syllabus-paste">
                Hoặc dán nhanh mục lục / đề cương ôn tập
              </FieldLabel>
              <Textarea
                id="dialog-syllabus-paste"
                rows={3}
                disabled={isGenerating}
                value={localSyllabus}
                placeholder="Mỗi dòng 1 chương hoặc chủ đề để AI chia chặng…"
                className="bg-background"
                onChange={(e) => setLocalSyllabus(e.target.value)}
                onBlur={() => onSyllabusBlur(localSyllabus)}
              />
              <FieldDescription>
                {documents.length === 0
                  ? 'Hãy tải lên ít nhất 1 tài liệu ở trên trước khi bấm tạo lộ trình AI (đề cương dán thêm là tùy chọn bổ sung ngữ cảnh).'
                  : 'AI sẽ đọc toàn bộ tài liệu đã tải lên cùng đề cương để sinh lộ trình 2 cấp chi tiết (chặng, bài học, công thức & bẫy đề thi).'}
              </FieldDescription>
            </Field>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                className="auth-pressable font-medium"
                disabled={!canGenerate || isBusy}
                onClick={() => void handleGenerateRoadmap(true)}
              >
                {isGenerating ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <SparklesIcon data-icon="inline-start" aria-hidden="true" />
                )}
                {isGenerating
                  ? `Đang tạo lộ trình (${roadmapProgress?.percent ?? 0}%)…`
                  : 'AI tạo mới lộ trình'}
              </Button>

              <Button
                type="button"
                variant="outline"
                className="auth-pressable bg-card font-medium"
                disabled={!canGenerate || isBusy}
                onClick={() => void handleGenerateRoadmap(false)}
              >
                Thêm chặng vào lộ trình cũ
              </Button>
            </div>

            {roadmapProgress ? (
              <div
                aria-live="polite"
                className="flex flex-col gap-2 rounded-xl border border-pillar-roadmap-fg/25 bg-pillar-roadmap-bg/35 px-4 py-3.5"
              >
                <Progress value={roadmapProgress.percent} className="gap-2">
                  <ProgressLabel className="min-w-0 flex-1 text-xs font-medium text-pillar-roadmap-fg">
                    {roadmapProgress.message}
                  </ProgressLabel>
                  <ProgressValue className="text-xs font-semibold text-pillar-roadmap-fg">
                    {(_formatted, value) => `${value ?? 0}%`}
                  </ProgressValue>
                </Progress>
                <p className="text-[11px] text-muted-foreground">
                  Vui lòng giữ hộp thoại mở trong lúc AI biên soạn bài học chi tiết.
                </p>
              </div>
            ) : null}

            {appliedNotice ? (
              <div className="auth-alert-enter">
                <Alert className="border-pillar-roadmap-fg/30 bg-pillar-roadmap-bg/40 text-pillar-roadmap-fg">
                  <CheckCircle2Icon aria-hidden="true" />
                  <AlertTitle>Đã cập nhật lộ trình học</AlertTitle>
                  <AlertDescription className="text-pillar-roadmap-fg/90">
                    {appliedNotice}
                  </AlertDescription>
                </Alert>
              </div>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(pendingDeleteDoc)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPendingDeleteDoc(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Xóa tài liệu &ldquo;{pendingDeleteDoc?.name}&rdquo;?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Tài liệu này sẽ bị xóa khỏi khóa học và bộ nhớ lưu trữ. Các chặng lộ
              trình đã tạo trước đó vẫn được giữ nguyên.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => void handleConfirmDelete()}
            >
              Xóa tài liệu
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
