import { apiClient } from '@/lib/apiClient'

export interface CourseDocument {
  id: string
  name: string
  sizeBytes: number
  type: string
  uploadedAt: string
  contentPreview?: string
}

export type LessonMastery = 'unrated' | 'weak' | 'okay' | 'mastered'

export interface LessonSection {
  id: string
  heading: string
  paragraphs: string[]
  takeaways: string[]
  subsections?: string[]
  examples?: string[]
  references?: string[]
}

export interface LessonConcept {
  id: string
  term: string
  formulaOrRule: string
  example: string
  relatedConcepts?: string[]
  difficulty?: 'basic' | 'advanced'
  commonMistakes?: string[]
}

export interface LessonExamTrap {
  id: string
  trap: string
  howToAvoid: string
  relatedTopics?: string[]
  preventionTips?: string[]
  relatedSectionId?: string
}

export interface StageLesson {
  id: string
  title: string
  estimatedMinutes: number
  mastery: LessonMastery
  objective?: string
  focusKeywords?: string[]
  sections: LessonSection[]
  concepts: LessonConcept[]
  examTraps: LessonExamTrap[]
}

export interface StageChecklistItem {
  id: string
  text: string
  done: boolean
}

export interface StudyStage {
  id: string
  title: string
  completed: boolean
  completedAt?: string
  summary?: string
  estimatedMinutes?: number
  keyPoints?: StageChecklistItem[]
  lessons?: StageLesson[]
  personalNote?: string
}

export interface QuizAttemptQuestion {
  prompt: string
  options: string[]
  correctIndex: number
  selectedIndex: number
  explanation: string
}

export interface WeakKnowledgeArea {
  topic: string
  whyMistaken: string
  studyAction: string
  questionNumbers: number[]
  suggestedStageId?: string | null
  suggestedLessonId?: string | null
  suggestedLessonTitle?: string | null
}

export interface QuizWeaknessAnalysis {
  summary: string
  weakAreas: WeakKnowledgeArea[]
  analyzedAt: string
}

export interface CompletedQuizRecord {
  id: string
  stageTitle: string
  stageId?: string
  lessonId?: string
  lessonTitle?: string
  difficulty: 'basic' | 'medium' | 'advanced'
  score: number
  totalQuestions: number
  completedAt: string
  submitted?: boolean
  questions: QuizAttemptQuestion[]
  weaknessAnalysis?: QuizWeaknessAnalysis | null
}

export interface CompletedEssayItem {
  prompt: string
  structureHint: string
  draft: string
  rubricPoints: string[]
  checkedIndices: number[]
  passed: boolean
  aiFeedback: string
  scorePercent?: number | null
  missingPoints?: string[]
  suggestedImprovements?: string[]
}

export interface CompletedEssayRecord {
  id: string
  stageTitle: string
  stageId?: string
  lessonId?: string
  lessonTitle?: string
  style: 'analysis' | 'compare' | 'case'
  prompt: string
  draft: string
  rubricPoints: string[]
  checkedCount: number
  aiFeedback: string
  passedCount?: number
  totalQuestions?: number
  items?: CompletedEssayItem[]
  completedAt: string
  submitted?: boolean
  weaknessAnalysis?: QuizWeaknessAnalysis | null
}

export interface AttemptPageResponse<T> {
  items: T[]
  total: number
  page: number
  size: number
  hasMore: boolean
}

export interface StudySubject {
  id: string
  name: string
  categoryId?: string
  categoryName?: string
  isPublic?: boolean
  authorName?: string
  learnersCount?: number
  examDate?: string
  goalNote?: string
  stages: StudyStage[]
  documents?: CourseDocument[]
  syllabusText?: string
  quizSessions: number
  essaySessions: number
  quizHistory?: CompletedQuizRecord[]
  essayHistory?: CompletedEssayRecord[]
  createdAt: string
}

export interface StudyWorkspaceData {
  subjects: StudySubject[]
  activeDates: string[]
}

export interface LibraryTemplate {
  id: string
  name: string
  category: string
  categoryId?: string
  summary: string
  stages: string[]
}

export interface CreateSubjectInput {
  name: string
  categoryId?: string
  isPublic?: boolean
  examDate?: string
  goalNote?: string
  stages?: string[]
}

export const LIBRARY_TEMPLATES: LibraryTemplate[] = [
  {
    id: 'tpl-microecon',
    name: 'Kinh tế vi mô',
    category: 'Kinh tế',
    categoryId: 'kinh-te',
    summary: 'Khung ôn thi học kỳ gồm cung cầu, độ co giãn và cấu trúc thị trường.',
    stages: [
      'Quy luật cung, cầu và cân bằng thị trường',
      'Độ co giãn của cầu theo giá và tổng doanh thu',
      'Giá trần, giá sàn và phúc lợi xã hội',
      'Hành vi doanh nghiệp trong cạnh tranh hoàn hảo',
    ],
  },
]

export function getTodayIsoDate(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getIsoDateOffset(daysOffset: number): string {
  const date = new Date()
  date.setDate(date.getDate() + daysOffset)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function calculateStreakDays(activeDates: string[]): number {
  if (activeDates.length === 0) return 0
  const dateSet = new Set(activeDates)
  const today = getTodayIsoDate()
  const yesterday = getIsoDateOffset(-1)

  let cursorOffset = dateSet.has(today) ? 0 : dateSet.has(yesterday) ? -1 : null
  if (cursorOffset === null) return 0

  let streak = 0
  while (dateSet.has(getIsoDateOffset(cursorOffset))) {
    streak += 1
    cursorOffset -= 1
  }
  return streak
}

export interface WeekDayStatus {
  isoDate: string
  shortLabel: string
  active: boolean
  isToday: boolean
}

const WEEKDAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const

export function getLast7DaysStatus(activeDates: string[]): WeekDayStatus[] {
  const dateSet = new Set(activeDates)
  const items: WeekDayStatus[] = []
  for (let offset = -6; offset <= 0; offset += 1) {
    const d = new Date()
    d.setDate(d.getDate() + offset)
    const isoDate = getIsoDateOffset(offset)
    items.push({
      isoDate,
      shortLabel: WEEKDAY_LABELS[d.getDay()],
      active: dateSet.has(isoDate),
      isToday: offset === 0,
    })
  }
  return items
}

export function getDaysUntilExam(examDate?: string): number | null {
  if (!examDate) return null
  const [year, month, day] = examDate.split('-').map(Number)
  if (!year || !month || !day) return null
  const target = new Date(year, month - 1, day)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diffMs = target.getTime() - today.getTime()
  return Math.round(diffMs / (1000 * 60 * 60 * 24))
}

export function formatExamDate(examDate?: string): string | null {
  if (!examDate) return null
  const [year, month, day] = examDate.split('-').map(Number)
  if (!year || !month || !day) return null
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(year, month - 1, day))
}

export function getStageLessons(stage: StudyStage): StageLesson[] {
  if (stage.lessons && stage.lessons.length > 0) {
    return stage.lessons
  }
  return [
    {
      id: `${stage.id}_l1`,
      title: `Tổng quan & khái niệm cốt lõi: ${stage.title}`,
      estimatedMinutes: 15,
      mastery: 'unrated',
      sections: [
        {
          id: `${stage.id}_l1_s1`,
          heading: '1. Khái niệm trọng tâm cần nắm',
          paragraphs: [
            stage.summary ||
              `Tải tài liệu môn học và bấm “Tạo lộ trình AI” để AI xây dựng nội dung chi tiết cho chặng “${stage.title}”.`,
          ],
          takeaways: [
            'Xác định định nghĩa cốt lõi và điều kiện áp dụng.',
            'Luyện thêm Quiz và Tự luận ngay sau khi đọc xong chặng.',
          ],
        },
      ],
      concepts: [
        {
          id: `${stage.id}_l1_c1`,
          term: 'Khung ghi nhớ nhanh',
          formulaOrRule: 'Định nghĩa + Điều kiện áp dụng + Ví dụ minh họa',
          example: `Áp dụng cho chủ đề ${stage.title}.`,
        },
      ],
      examTraps: [
        {
          id: `${stage.id}_l1_t1`,
          trap: 'Bỏ qua điều kiện giả định của lý thuyết khi làm câu hỏi trắc nghiệm.',
          howToAvoid: 'Gạch chân các từ khóa giới hạn điều kiện trước khi chọn đáp án.',
        },
      ],
    },
  ]
}

export const studyService = {
  async getWorkspace(): Promise<StudyWorkspaceData> {
    const { data } = await apiClient.get<StudyWorkspaceData>('/api/v1/courses')
    return {
      subjects: Array.isArray(data.subjects) ? data.subjects : [],
      activeDates: Array.isArray(data.activeDates) ? data.activeDates : [],
    }
  },

  async getCourse(courseId: string): Promise<StudySubject> {
    const { data } = await apiClient.get<StudySubject>(
      `/api/v1/courses/${encodeURIComponent(courseId)}`,
    )
    return data
  },

  async createSubject(input: CreateSubjectInput): Promise<StudySubject> {
    const { data } = await apiClient.post<StudySubject>('/api/v1/courses', {
      name: input.name.trim(),
      categoryId: input.categoryId || undefined,
      isPublic: Boolean(input.isPublic),
      examDate: input.examDate || undefined,
      goalNote: input.goalNote?.trim() || undefined,
      stages: input.stages?.filter((s) => s.trim().length > 0),
    })
    return data
  },

  async seedSampleSubject(): Promise<StudySubject> {
    const tpl = LIBRARY_TEMPLATES[0]
    return this.createSubject({
      name: tpl.name,
      categoryId: tpl.categoryId,
      isPublic: false,
      examDate: getIsoDateOffset(14),
      goalNote: 'Ôn chắc trắc nghiệm và bài tập tự luận trước kỳ thi cuối kỳ',
      stages: tpl.stages,
    })
  },

  async updateSubject(
    courseId: string,
    patch: {
      name?: string
      categoryId?: string
      isPublic?: boolean
      examDate?: string
      goalNote?: string
      syllabusText?: string
    },
  ): Promise<StudySubject> {
    const { data } = await apiClient.patch<StudySubject>(
      `/api/v1/courses/${encodeURIComponent(courseId)}`,
      patch,
    )
    return data
  },

  async deleteSubject(courseId: string): Promise<void> {
    await apiClient.delete(`/api/v1/courses/${encodeURIComponent(courseId)}`)
  },

  async toggleStage(
    courseId: string,
    stageId: string,
    nextCompleted: boolean,
  ): Promise<StudySubject> {
    const { data } = await apiClient.patch<StudySubject>(
      `/api/v1/courses/${encodeURIComponent(courseId)}/stages/${encodeURIComponent(stageId)}`,
      { completed: nextCompleted },
    )
    return data
  },

  async updateStageNote(
    courseId: string,
    stageId: string,
    personalNote: string,
  ): Promise<StudySubject> {
    const { data } = await apiClient.patch<StudySubject>(
      `/api/v1/courses/${encodeURIComponent(courseId)}/stages/${encodeURIComponent(stageId)}`,
      { personalNote },
    )
    return data
  },

  async addStage(courseId: string, title: string): Promise<StudySubject> {
    const { data } = await apiClient.post<StudySubject>(
      `/api/v1/courses/${encodeURIComponent(courseId)}/stages`,
      { title: title.trim() },
    )
    return data
  },

  async deleteStage(courseId: string, stageId: string): Promise<StudySubject> {
    const { data } = await apiClient.delete<StudySubject>(
      `/api/v1/courses/${encodeURIComponent(courseId)}/stages/${encodeURIComponent(stageId)}`,
    )
    return data
  },

  async updateLessonMastery(
    courseId: string,
    stageId: string,
    lessonId: string,
    mastery: LessonMastery,
  ): Promise<StudySubject> {
    const { data } = await apiClient.patch<StudySubject>(
      `/api/v1/courses/${encodeURIComponent(courseId)}/stages/${encodeURIComponent(stageId)}/lessons/${encodeURIComponent(lessonId)}/mastery`,
      { mastery },
    )
    return data
  },

  async uploadDocument(
    courseId: string,
    file: File,
    onProgress?: (percent: number) => void,
  ): Promise<CourseDocument> {
    const formData = new FormData()
    formData.append('file', file)
    const { data } = await apiClient.post<CourseDocument>(
      `/api/v1/courses/${encodeURIComponent(courseId)}/documents`,
      formData,
      {
        onUploadProgress(event) {
          if (!onProgress || !event.total) return
          const pct = Math.min(100, Math.round((event.loaded * 100) / event.total))
          onProgress(pct)
        },
      },
    )
    return data
  },

  async downloadDocument(
    courseId: string,
    docId: string,
    filename: string,
  ): Promise<void> {
    const response = await apiClient.get<Blob>(
      `/api/v1/courses/${encodeURIComponent(courseId)}/documents/${encodeURIComponent(docId)}/download`,
      { responseType: 'blob' },
    )
    const url = URL.createObjectURL(response.data)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  },

  async deleteDocument(courseId: string, docId: string): Promise<void> {
    await apiClient.delete(
      `/api/v1/courses/${encodeURIComponent(courseId)}/documents/${encodeURIComponent(docId)}`,
    )
  },

  async listQuizAttempts(
    courseId: string,
    page = 0,
    size = 10,
  ): Promise<AttemptPageResponse<CompletedQuizRecord>> {
    const { data } = await apiClient.get<
      AttemptPageResponse<CompletedQuizRecord>
    >(`/api/v1/courses/${encodeURIComponent(courseId)}/quiz-attempts`, {
      params: { page, size },
    })
    return data
  },

  async saveQuizAttempt(
    courseId: string,
    input: {
      attemptId?: string
      stageId?: string
      stageTitle: string
      lessonId?: string
      lessonTitle?: string
      difficulty: 'basic' | 'medium' | 'advanced'
      score: number
      totalQuestions: number
      questions: QuizAttemptQuestion[]
    },
  ): Promise<StudySubject> {
    const { data } = await apiClient.post<StudySubject>(
      `/api/v1/courses/${encodeURIComponent(courseId)}/quiz-attempts`,
      input,
    )
    return data
  },

  async listEssayAttempts(
    courseId: string,
    page = 0,
    size = 10,
  ): Promise<AttemptPageResponse<CompletedEssayRecord>> {
    const { data } = await apiClient.get<
      AttemptPageResponse<CompletedEssayRecord>
    >(`/api/v1/courses/${encodeURIComponent(courseId)}/essay-attempts`, {
      params: { page, size },
    })
    return data
  },

  async saveEssayAttempt(
    courseId: string,
    input: {
      attemptId?: string
      stageId?: string
      stageTitle: string
      lessonId?: string
      lessonTitle?: string
      style: 'analysis' | 'compare' | 'case'
      prompt: string
      draft: string
      rubricPoints: string[]
      checkedCount: number
      aiFeedback: string
      passedCount?: number
      totalQuestions?: number
      items?: CompletedEssayItem[]
    },
  ): Promise<StudySubject> {
    const { data } = await apiClient.post<StudySubject>(
      `/api/v1/courses/${encodeURIComponent(courseId)}/essay-attempts`,
      input,
    )
    return data
  },

  async recordFocusSession(): Promise<string[]> {
    const { data } = await apiClient.post<string[]>('/api/v1/courses/activity')
    return data
  },
}

const STAGE_PREFIX_RE =
  /^\s*(?:Chặng|Chương|Phần|Stage|Module)\s*\d+\s*[:\-–—.]\s*/iu
const LESSON_PREFIX_RE =
  /^\s*(?:Bài(?:\s*học)?|Lesson)\s*\d+(?:\.\d+)?\s*[:\-–—.]\s*/iu

export function cleanStageTitle(title: string): string {
  const trimmed = title.trim()
  const cleaned = trimmed.replace(STAGE_PREFIX_RE, '').trim()
  return cleaned || trimmed
}

export function cleanLessonTitle(title: string): string {
  const trimmed = title.trim()
  const cleaned = trimmed.replace(LESSON_PREFIX_RE, '').trim()
  return cleaned || trimmed
}
