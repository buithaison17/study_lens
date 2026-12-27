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
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import {
  courseAiService,
  type GeneratedStageDraft,
} from '@/services/courseAiService'
import type { CourseDocument } from '@/services/studyService'

interface CourseDocumentsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  courseName: string
  documents: CourseDocument[]
  syllabusText: string
  onAddDocuments: (docs: Omit<CourseDocument, 'id' | 'uploadedAt'>[]) => void
  onRemoveDocument: (docId: string) => void
  onSyllabusChange: (text: string) => void
  onApplyStages: (
    stages: GeneratedStageDraft[],
    mode: 'replace' | 'append',
  ) => void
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
  courseName,
  documents,
  syllabusText,
  onAddDocuments,
  onRemoveDocument,
  onSyllabusChange,
  onApplyStages,
}: CourseDocumentsDialogProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const blobUrlsRef = useRef<Record<string, string>>({})

  const [isDragging, setIsDragging] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [pendingDeleteDoc, setPendingDeleteDoc] =
    useState<CourseDocument | null>(null)
  const [generatedPreview, setGeneratedPreview] = useState<{
    stages: GeneratedStageDraft[]
    summary: string
  } | null>(null)
  const [appliedNotice, setAppliedNotice] = useState<string | null>(null)

  const canGenerate = documents.length > 0 || syllabusText.trim().length >= 8

  async function handleFileList(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return
    const files = Array.from(fileList)

    const items = await Promise.all(
      files.map(async (file) => {
        const objectUrl = URL.createObjectURL(file)
        blobUrlsRef.current[file.name] = objectUrl

        let contentPreview: string | undefined
        if (
          file.size <= 120_000 &&
          (file.type.startsWith('text/') ||
            /\.(txt|md|csv|json)$/i.test(file.name))
        ) {
          try {
            contentPreview = await file.text()
          } catch {
            contentPreview = undefined
          }
        }

        return {
          name: file.name,
          sizeBytes: file.size,
          type: file.type || 'application/octet-stream',
          contentPreview,
        }
      }),
    )

    onAddDocuments(items)
    setAppliedNotice(null)
  }

  function handleDownloadDocument(doc: CourseDocument) {
    const existingBlobUrl = blobUrlsRef.current[doc.name]
    const link = document.createElement('a')
    link.download = doc.name

    if (existingBlobUrl) {
      link.href = existingBlobUrl
      link.click()
      return
    }

    const fallbackText =
      doc.contentPreview ??
      `StudyLens — Tài liệu đã lưu\nKhóa học: ${courseName}\nTên tệp: ${doc.name}\nDung lượng: ${formatBytes(doc.sizeBytes)}\nNgày tải lên: ${formatUploadDate(doc.uploadedAt)}\n`
    const blob = new Blob([fallbackText], { type: 'text/plain;charset=utf-8' })
    const tempUrl = URL.createObjectURL(blob)
    link.href = tempUrl
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(tempUrl), 1000)
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
    void handleFileList(event.dataTransfer.files)
  }

  async function handleGenerateRoadmap() {
    if (!canGenerate) return
    setIsGenerating(true)
    setAppliedNotice(null)
    try {
      const result = await courseAiService.generateRoadmapFromMaterials({
        courseName,
        documents,
        syllabusText,
      })
      setGeneratedPreview(result)
    } finally {
      setIsGenerating(false)
    }
  }

  function handleConfirmApply(mode: 'replace' | 'append') {
    if (!generatedPreview) return
    onApplyStages(generatedPreview.stages, mode)
    setAppliedNotice(
      mode === 'replace'
        ? `Đã cập nhật lộ trình mới gồm ${generatedPreview.stages.length} chặng từ AI.`
        : `Đã thêm ${generatedPreview.stages.length} chặng mới vào lộ trình hiện tại.`,
    )
    setGeneratedPreview(null)
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[88dvh] overflow-y-auto overscroll-contain sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl">
              Tài liệu khóa học ({documents.length})
            </DialogTitle>
            <DialogDescription>
              Xem các tài liệu đang có, tải xuống, xóa hoặc tải thêm tệp mới để AI
              phân tích và tạo lộ trình cho môn {courseName}.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-5">
            {/* Existing documents list */}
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
                          aria-label={`Tải xuống ${doc.name}`}
                          className="text-xs text-primary hover:bg-pillar-roadmap-bg/50 hover:text-primary"
                          onClick={() => handleDownloadDocument(doc)}
                        >
                          <DownloadIcon data-icon="inline-start" aria-hidden="true" />
                          Tải xuống
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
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

            {/* Upload new documents */}
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragging(true)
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
                Hỗ trợ PDF, DOCX, PPTX, TXT, Markdown
              </p>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md"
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
                className="auth-pressable mt-1 bg-card font-medium"
                onClick={() => fileInputRef.current?.click()}
              >
                Chọn tệp từ máy
              </Button>
            </div>

            {/* Optional syllabus paste + AI generate */}
            <Field>
              <FieldLabel htmlFor="dialog-syllabus-paste">
                Hoặc dán nhanh mục lục / đề cương ôn tập
              </FieldLabel>
              <Textarea
                id="dialog-syllabus-paste"
                rows={3}
                value={syllabusText}
                placeholder="Mỗi dòng 1 chương hoặc chủ đề để AI chia chặng…"
                className="bg-background"
                onChange={(e) => onSyllabusChange(e.target.value)}
              />
              <FieldDescription>
                Sau khi thêm tài liệu hoặc dán đề cương, bạn có thể nhờ AI sinh lại
                lộ trình ngay.
              </FieldDescription>
            </Field>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                className="auth-pressable font-medium"
                disabled={!canGenerate || isGenerating}
                onClick={handleGenerateRoadmap}
              >
                {isGenerating ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <SparklesIcon data-icon="inline-start" aria-hidden="true" />
                )}
                {isGenerating
                  ? 'AI đang phân tích…'
                  : 'AI phân tích & tạo lộ trình'}
              </Button>
            </div>

            {generatedPreview ? (
              <div className="auth-alert-enter flex flex-col gap-3 rounded-xl border border-primary/30 bg-pillar-roadmap-bg/35 p-4">
                <span className="text-sm font-semibold text-pillar-roadmap-fg">
                  Đề xuất lộ trình từ StudyLens AI
                </span>
                <p className="text-xs text-foreground/85">
                  {generatedPreview.summary}
                </p>
                <ol className="flex flex-col gap-1.5 text-sm text-foreground">
                  {generatedPreview.stages.map((stage, idx) => (
                    <li key={stage.title} className="flex items-baseline gap-2">
                      <span className="text-xs font-semibold text-primary tabular-nums">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{stage.title}</span>
                    </li>
                  ))}
                </ol>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    className="auth-pressable font-medium"
                    onClick={() => handleConfirmApply('append')}
                  >
                    Thêm vào lộ trình
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="auth-pressable bg-card font-medium"
                    onClick={() => handleConfirmApply('replace')}
                  >
                    Thay thế lộ trình cũ
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setGeneratedPreview(null)}
                  >
                    Bỏ qua
                  </Button>
                </div>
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
              Tài liệu này sẽ bị gỡ khỏi khóa học. Các chặng lộ trình đã tạo trước đó
              vẫn được giữ nguyên.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (pendingDeleteDoc) {
                  onRemoveDocument(pendingDeleteDoc.id)
                  setPendingDeleteDoc(null)
                }
              }}
            >
              Xóa tài liệu
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
