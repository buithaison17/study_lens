export interface CourseDocument {
  id: string
  name: string
  sizeBytes: number
  type: string
  uploadedAt: string
  /** Optional small text/data content enabling real client-side download */
  contentPreview?: string
}

export type LessonMastery = 'unrated' | 'weak' | 'okay' | 'mastered'

export interface LessonSection {
  id: string
  heading: string
  paragraphs: string[]
  takeaways: string[]
}

export interface LessonConcept {
  id: string
  term: string
  formulaOrRule: string
  example: string
}

export interface LessonExamTrap {
  id: string
  trap: string
  howToAvoid: string
}

export interface StageLesson {
  id: string
  title: string
  estimatedMinutes: number
  mastery: LessonMastery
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

export interface CompletedQuizRecord {
  id: string
  stageTitle: string
  difficulty: 'basic' | 'medium' | 'advanced'
  score: number
  totalQuestions: number
  completedAt: string
  questions: QuizAttemptQuestion[]
}

export interface CompletedEssayItem {
  prompt: string
  structureHint: string
  draft: string
  rubricPoints: string[]
  checkedIndices: number[]
  passed: boolean
  aiFeedback: string
}

export interface CompletedEssayRecord {
  id: string
  stageTitle: string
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
}

export interface StudySubject {
  id: string
  name: string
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
  /** ISO date strings (YYYY-MM-DD) when the user completed at least one study activity */
  activeDates: string[]
}

export interface LibraryTemplate {
  id: string
  name: string
  category: string
  summary: string
  stages: string[]
}

export const LIBRARY_TEMPLATES: LibraryTemplate[] = [
  {
    id: 'tpl-microecon',
    name: 'Kinh tế vi mô',
    category: 'Kinh tế học',
    summary: 'Khung ôn thi học kỳ gồm cung cầu, độ co giãn và cấu trúc thị trường.',
    stages: [
      'Quy luật cung, cầu và cân bằng thị trường',
      'Độ co giãn của cầu theo giá và tổng doanh thu',
      'Giá trần, giá sàn và phúc lợi xã hội',
      'Hành vi doanh nghiệp trong cạnh tranh hoàn hảo',
    ],
  },
  {
    id: 'tpl-calculus',
    name: 'Giải tích 1',
    category: 'Toán đại cương',
    summary: 'Lộ trình luyện bài tập trọng tâm giới hạn, đạo hàm và tích phân.',
    stages: [
      'Giới hạn hàm số và tính liên tục',
      'Đạo hàm, vi phân và quy tắc L’Hôpital',
      'Khảo sát hàm số và bài toán cực trị',
      'Nguyên hàm và tích phân xác định',
    ],
  },
  {
    id: 'tpl-law',
    name: 'Pháp luật đại cương',
    category: 'Khoa học xã hội',
    summary: 'Hệ thống khái niệm pháp lý cơ bản kết hợp luyện tình huống tự luận.',
    stages: [
      'Nguồn gốc, bản chất và chức năng của Nhà nước',
      'Quy phạm pháp luật và quan hệ pháp luật',
      'Vi phạm pháp luật và trách nhiệm pháp lý',
    ],
  },
]

function getStorageKey(userId: string): string {
  return `studylens_workspace_${userId}`
}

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

function emptyWorkspace(): StudyWorkspaceData {
  return {
    subjects: [],
    activeDates: [],
  }
}

function readWorkspace(userId: string): StudyWorkspaceData {
  try {
    const raw = localStorage.getItem(getStorageKey(userId))
    if (!raw) return emptyWorkspace()
    const parsed = JSON.parse(raw) as Partial<StudyWorkspaceData>
    return {
      subjects: Array.isArray(parsed.subjects) ? parsed.subjects : [],
      activeDates: Array.isArray(parsed.activeDates) ? parsed.activeDates : [],
    }
  } catch {
    return emptyWorkspace()
  }
}

function writeWorkspace(userId: string, data: StudyWorkspaceData): void {
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(data))
  } catch {
    // Ignore storage quota issues in mock mode
  }
}

function recordTodayActivity(activeDates: string[]): string[] {
  const today = getTodayIsoDate()
  if (activeDates.includes(today)) return activeDates
  return [...activeDates, today]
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

export const studyService = {
  getWorkspace(userId: string): StudyWorkspaceData {
    return readWorkspace(userId)
  },

  createSubject(
    userId: string,
    input: { name: string; examDate?: string; goalNote?: string; stages: string[] },
  ): StudyWorkspaceData {
    const current = readWorkspace(userId)
    const cleanedStages = input.stages
      .map((s) => s.trim())
      .filter(Boolean)
      .map((title, idx) => ({
        id: `stage_${Date.now()}_${idx}`,
        title,
        completed: false,
      }))

    const newSubject: StudySubject = {
      id: `sub_${Date.now()}`,
      name: input.name.trim(),
      examDate: input.examDate || undefined,
      goalNote: input.goalNote?.trim() || undefined,
      stages:
        cleanedStages.length > 0
          ? cleanedStages
          : [{ id: `stage_${Date.now()}_0`, title: 'Hệ thống kiến thức trọng tâm', completed: false }],
      quizSessions: 0,
      essaySessions: 0,
      createdAt: new Date().toISOString(),
    }

    const updated: StudyWorkspaceData = {
      ...current,
      subjects: [newSubject, ...current.subjects],
    }
    writeWorkspace(userId, updated)
    return updated
  },

  seedSampleSubject(userId: string): StudyWorkspaceData {
    const tpl = LIBRARY_TEMPLATES[0]
    const examDate = getIsoDateOffset(14)
    return this.createSubject(userId, {
      name: tpl.name,
      examDate,
      goalNote: 'Ôn chắc trắc nghiệm và bài tập tự luận trước kỳ thi cuối kỳ',
      stages: tpl.stages,
    })
  },

  importFromTemplate(userId: string, template: LibraryTemplate): StudyWorkspaceData {
    return this.createSubject(userId, {
      name: template.name,
      examDate: getIsoDateOffset(21),
      goalNote: template.summary,
      stages: template.stages,
    })
  },

  deleteSubject(userId: string, subjectId: string): StudyWorkspaceData {
    const current = readWorkspace(userId)
    const updated: StudyWorkspaceData = {
      ...current,
      subjects: current.subjects.filter((s) => s.id !== subjectId),
    }
    writeWorkspace(userId, updated)
    return updated
  },

  toggleStage(
    userId: string,
    subjectId: string,
    stageId: string,
  ): StudyWorkspaceData {
    const current = readWorkspace(userId)
    let didComplete = false

    const subjects = current.subjects.map((subject) => {
      if (subject.id !== subjectId) return subject
      return {
        ...subject,
        stages: subject.stages.map((stage) => {
          if (stage.id !== stageId) return stage
          const nextCompleted = !stage.completed
          if (nextCompleted) didComplete = true
          return {
            ...stage,
            completed: nextCompleted,
            completedAt: nextCompleted ? new Date().toISOString() : undefined,
          }
        }),
      }
    })

    const updated: StudyWorkspaceData = {
      subjects,
      activeDates: didComplete
        ? recordTodayActivity(current.activeDates)
        : current.activeDates,
    }
    writeWorkspace(userId, updated)
    return updated
  },

  addStage(
    userId: string,
    subjectId: string,
    stageTitle: string,
  ): StudyWorkspaceData {
    const trimmed = stageTitle.trim()
    if (!trimmed) return readWorkspace(userId)

    const current = readWorkspace(userId)
    const updated: StudyWorkspaceData = {
      ...current,
      subjects: current.subjects.map((subject) => {
        if (subject.id !== subjectId) return subject
        return {
          ...subject,
          stages: [
            ...subject.stages,
            {
              id: `stage_${Date.now()}`,
              title: trimmed,
              completed: false,
            },
          ],
        }
      }),
    }
    writeWorkspace(userId, updated)
    return updated
  },

  recordPracticeSession(
    userId: string,
    subjectId: string,
    type: 'quiz' | 'essay',
  ): StudyWorkspaceData {
    const current = readWorkspace(userId)
    const updated: StudyWorkspaceData = {
      subjects: current.subjects.map((subject) => {
        if (subject.id !== subjectId) return subject
        return {
          ...subject,
          quizSessions:
            type === 'quiz' ? subject.quizSessions + 1 : subject.quizSessions,
          essaySessions:
            type === 'essay' ? subject.essaySessions + 1 : subject.essaySessions,
        }
      }),
      activeDates: recordTodayActivity(current.activeDates),
    }
    writeWorkspace(userId, updated)
    return updated
  },

  saveQuizAttempt(
    userId: string,
    subjectId: string,
    attempt: Omit<CompletedQuizRecord, 'id' | 'completedAt'>,
  ): StudyWorkspaceData {
    const current = readWorkspace(userId)
    const record: CompletedQuizRecord = {
      ...attempt,
      id: `quiz_attempt_${Date.now()}`,
      completedAt: new Date().toISOString(),
    }
    const updated: StudyWorkspaceData = {
      subjects: current.subjects.map((subject) => {
        if (subject.id !== subjectId) return subject
        return {
          ...subject,
          quizSessions: subject.quizSessions + 1,
          quizHistory: [record, ...(subject.quizHistory ?? [])],
        }
      }),
      activeDates: recordTodayActivity(current.activeDates),
    }
    writeWorkspace(userId, updated)
    return updated
  },

  saveEssayAttempt(
    userId: string,
    subjectId: string,
    attempt: Omit<CompletedEssayRecord, 'id' | 'completedAt'>,
  ): StudyWorkspaceData {
    const current = readWorkspace(userId)
    const record: CompletedEssayRecord = {
      ...attempt,
      id: `essay_attempt_${Date.now()}`,
      completedAt: new Date().toISOString(),
    }
    const updated: StudyWorkspaceData = {
      subjects: current.subjects.map((subject) => {
        if (subject.id !== subjectId) return subject
        return {
          ...subject,
          essaySessions: subject.essaySessions + 1,
          essayHistory: [record, ...(subject.essayHistory ?? [])],
        }
      }),
      activeDates: recordTodayActivity(current.activeDates),
    }
    writeWorkspace(userId, updated)
    return updated
  },

  recordFocusSession(userId: string): StudyWorkspaceData {
    const current = readWorkspace(userId)
    const updated: StudyWorkspaceData = {
      ...current,
      activeDates: recordTodayActivity(current.activeDates),
    }
    writeWorkspace(userId, updated)
    return updated
  },

  addDocuments(
    userId: string,
    subjectId: string,
    docs: Omit<CourseDocument, 'id' | 'uploadedAt'>[],
  ): StudyWorkspaceData {
    const current = readWorkspace(userId)
    const now = new Date().toISOString()
    const newDocs: CourseDocument[] = docs.map((d, idx) => ({
      ...d,
      id: `doc_${Date.now()}_${idx}`,
      uploadedAt: now,
    }))

    const updated: StudyWorkspaceData = {
      ...current,
      subjects: current.subjects.map((subject) => {
        if (subject.id !== subjectId) return subject
        return {
          ...subject,
          documents: [...(subject.documents ?? []), ...newDocs],
        }
      }),
    }
    writeWorkspace(userId, updated)
    return updated
  },

  removeDocument(
    userId: string,
    subjectId: string,
    docId: string,
  ): StudyWorkspaceData {
    const current = readWorkspace(userId)
    const updated: StudyWorkspaceData = {
      ...current,
      subjects: current.subjects.map((subject) => {
        if (subject.id !== subjectId) return subject
        return {
          ...subject,
          documents: (subject.documents ?? []).filter((d) => d.id !== docId),
        }
      }),
    }
    writeWorkspace(userId, updated)
    return updated
  },

  saveSyllabusText(
    userId: string,
    subjectId: string,
    syllabusText: string,
  ): StudyWorkspaceData {
    const current = readWorkspace(userId)
    const updated: StudyWorkspaceData = {
      ...current,
      subjects: current.subjects.map((subject) =>
        subject.id === subjectId ? { ...subject, syllabusText } : subject,
      ),
    }
    writeWorkspace(userId, updated)
    return updated
  },

  applyGeneratedStages(
    userId: string,
    subjectId: string,
    stageItems: Array<
      | string
      | {
          title: string
          summary?: string
          estimatedMinutes?: number
          keyPoints?: string[]
          lessons?: StageLesson[]
        }
    >,
    mode: 'replace' | 'append',
  ): StudyWorkspaceData {
    const normalized = stageItems
      .map((item) =>
        typeof item === 'string'
          ? { title: item.trim() }
          : { ...item, title: item.title.trim() },
      )
      .filter((item) => Boolean(item.title))
    if (normalized.length === 0) return readWorkspace(userId)

    const current = readWorkspace(userId)
    const now = Date.now()
    const generated: StudyStage[] = normalized.map((item, idx) => {
      const stageId = `stage_ai_${now}_${idx}`
      const baseStage: StudyStage = {
        id: stageId,
        title: item.title,
        completed: false,
        summary:
          item.summary ??
          `Nắm chắc khái niệm cốt lõi, điều kiện áp dụng và dạng câu hỏi trọng tâm của “${item.title}”.`,
        estimatedMinutes: item.estimatedMinutes ?? 40,
        keyPoints: (
          item.keyPoints ?? [
            'Hệ thống định nghĩa và khái niệm trọng tâm',
            'Phân tích ví dụ minh họa và bẫy thường gặp',
            'Tự kiểm tra nhanh bằng Quiz và dàn ý Tự luận',
          ]
        ).map((text, pIdx) => ({
          id: `kp_${now}_${idx}_${pIdx}`,
          text,
          done: false,
        })),
      }
      return {
        ...baseStage,
        lessons: item.lessons ?? getStageLessons(baseStage),
      }
    })

    const updated: StudyWorkspaceData = {
      ...current,
      subjects: current.subjects.map((subject) => {
        if (subject.id !== subjectId) return subject
        return {
          ...subject,
          stages:
            mode === 'replace'
              ? generated
              : [...subject.stages, ...generated],
        }
      }),
    }
    writeWorkspace(userId, updated)
    return updated
  },

  updateLessonMastery(
    userId: string,
    subjectId: string,
    stageId: string,
    lessonId: string,
    mastery: LessonMastery,
  ): StudyWorkspaceData {
    const current = readWorkspace(userId)
    const updated: StudyWorkspaceData = {
      ...current,
      subjects: current.subjects.map((subject) => {
        if (subject.id !== subjectId) return subject
        return {
          ...subject,
          stages: subject.stages.map((stage) => {
            if (stage.id !== stageId) return stage
            const existingLessons = getStageLessons(stage)
            return {
              ...stage,
              lessons: existingLessons.map((lesson) =>
                lesson.id === lessonId ? { ...lesson, mastery } : lesson,
              ),
            }
          }),
        }
      }),
    }
    writeWorkspace(userId, updated)
    return updated
  },

  toggleStageKeyPoint(
    userId: string,
    subjectId: string,
    stageId: string,
    pointId: string,
  ): StudyWorkspaceData {
    const current = readWorkspace(userId)
    const updated: StudyWorkspaceData = {
      ...current,
      subjects: current.subjects.map((subject) => {
        if (subject.id !== subjectId) return subject
        return {
          ...subject,
          stages: subject.stages.map((stage) => {
            if (stage.id !== stageId) return stage
            const existing = stage.keyPoints ?? getDefaultKeyPoints(stage)
            return {
              ...stage,
              keyPoints: existing.map((kp) =>
                kp.id === pointId ? { ...kp, done: !kp.done } : kp,
              ),
            }
          }),
        }
      }),
    }
    writeWorkspace(userId, updated)
    return updated
  },

  updateStageNote(
    userId: string,
    subjectId: string,
    stageId: string,
    personalNote: string,
  ): StudyWorkspaceData {
    const current = readWorkspace(userId)
    const updated: StudyWorkspaceData = {
      ...current,
      subjects: current.subjects.map((subject) => {
        if (subject.id !== subjectId) return subject
        return {
          ...subject,
          stages: subject.stages.map((stage) =>
            stage.id === stageId ? { ...stage, personalNote } : stage,
          ),
        }
      }),
    }
    writeWorkspace(userId, updated)
    return updated
  },

  deleteStage(
    userId: string,
    subjectId: string,
    stageId: string,
  ): StudyWorkspaceData {
    const current = readWorkspace(userId)
    const updated: StudyWorkspaceData = {
      ...current,
      subjects: current.subjects.map((subject) => {
        if (subject.id !== subjectId) return subject
        return {
          ...subject,
          stages: subject.stages.filter((stage) => stage.id !== stageId),
        }
      }),
    }
    writeWorkspace(userId, updated)
    return updated
  },
}

export function getDefaultKeyPoints(stage: StudyStage): StageChecklistItem[] {
  return [
    {
      id: `${stage.id}_kp_1`,
      text: `Đọc hiểu khái niệm và cấu trúc cốt lõi của “${stage.title}”`,
      done: stage.completed,
    },
    {
      id: `${stage.id}_kp_2`,
      text: 'Ghi chú lại công thức, điều kiện áp dụng và các điểm dễ nhầm',
      done: stage.completed,
    },
    {
      id: `${stage.id}_kp_3`,
      text: 'Hoàn thành ít nhất 1 phiên Quiz hoặc dàn ý Tự luận kiểm chứng',
      done: stage.completed,
    },
  ]
}

export function getStageLessons(stage: StudyStage): StageLesson[] {
  if (stage.lessons && stage.lessons.length > 0) {
    return stage.lessons
  }

  return [
    {
      id: `${stage.id}_l1`,
      title: `Khái niệm cốt lõi & nền tảng: ${stage.title}`,
      estimatedMinutes: 15,
      mastery: 'unrated',
      sections: [
        {
          id: `${stage.id}_l1_s1`,
          heading: '1. Bản chất và phạm vi kiến thức',
          paragraphs: [
            `Chặng “${stage.title}” đóng vai trò nền tảng để giải thích các câu hỏi lý thuyết lẫn bài tập tình huống trong đề thi. Khi bắt đầu, bạn cần tách bạch định nghĩa chính, chủ thể tham gia và các giả định đi kèm.`,
            'Thay vì học thuộc nguyên đoạn văn dài, hãy ghi nhớ theo cấu trúc 3 tầng: Khái niệm là gì → Điều kiện nào làm nó xuất hiện → Hệ quả trực tiếp của nó là gì.',
          ],
          takeaways: [
            'Ghi nhớ chính xác từ khóa định nghĩa và phạm vi áp dụng.',
            'Luôn gắn khái niệm với bối cảnh hoặc giả định ban đầu (ceteris paribus / điều kiện chuẩn).',
          ],
        },
        {
          id: `${stage.id}_l1_s2`,
          heading: '2. Mối liên hệ với các nội dung liên quan',
          paragraphs: [
            'Trong đề thi tổng hợp, giảng viên thường không hỏi định nghĩa đơn lẻ mà yêu cầu phân biệt hai khái niệm gần nghĩa hoặc chỉ ra sự dịch chuyển khi một biến số thay đổi.',
          ],
          takeaways: [
            'Phân biệt rõ biến nội sinh (di chuyển dọc) và biến ngoại sinh (dịch chuyển toàn bộ).',
            'Tự đặt câu hỏi “Nếu yếu tố X tăng thì Y thay đổi theo chiều nào?”.',
          ],
        },
      ],
      concepts: [
        {
          id: `${stage.id}_l1_c1`,
          term: 'Quy tắc nhận diện bản chất',
          formulaOrRule: 'Khái niệm chuẩn = Đối tượng + Đặc trưng cốt lõi + Điều kiện áp dụng',
          example:
            'Khi phân tích một hiện tượng trong đề, luôn nêu rõ giả định “các yếu tố khác không đổi” trước khi kết luận chiều biến động.',
        },
      ],
      examTraps: [
        {
          id: `${stage.id}_l1_t1`,
          trap: 'Nhầm lẫn giữa định nghĩa tổng quát và trường hợp đặc biệt chỉ đúng trong một điều kiện hẹp.',
          howToAvoid:
            'Đọc kỹ các từ khóa giới hạn như “luôn luôn”, “chỉ khi”, “trong ngắn hạn” trước khi chốt đáp án.',
        },
      ],
    },
    {
      id: `${stage.id}_l2`,
      title: 'Cơ chế vận hành, công thức & ví dụ minh họa',
      estimatedMinutes: 20,
      mastery: 'unrated',
      sections: [
        {
          id: `${stage.id}_l2_s1`,
          heading: '1. Trình tự phân tích cơ chế tác động',
          paragraphs: [
            'Mọi bài tập phân tích trong chặng này đều tuân theo chuỗi nguyên nhân → cơ chế truyền dẫn → trạng thái cân bằng mới. Nếu bỏ qua bước trung gian, câu trả lời tự luận sẽ bị mất điểm lập luận.',
          ],
          takeaways: [
            'Trình bày từng bước theo chiều mũi tên nhân quả.',
            'Kiểm tra lại đơn vị đo và chiều dấu (+ / -) ở mỗi phép biến đổi.',
          ],
        },
      ],
      concepts: [
        {
          id: `${stage.id}_l2_c1`,
          term: 'Khung lập luận 3 bước',
          formulaOrRule: 'Biến động đầu vào → Tác động trực tiếp → Hệ quả & trạng thái mới',
          example:
            'Nếu yếu tố đầu vào thay đổi đột ngột, hãy chỉ ra tác động tức thời trước rồi mới phân tích phản ứng điều chỉnh ở giai đoạn tiếp theo.',
        },
      ],
      examTraps: [
        {
          id: `${stage.id}_l2_t1`,
          trap: 'Tính đúng con số cuối cùng nhưng quên giải thích ý nghĩa kinh tế/khoa học của kết quả.',
          howToAvoid:
            'Luôn viết thêm 1 câu kết luận ngắn diễn giải con số vừa tính được có ý nghĩa gì đối với bài toán.',
        },
      ],
    },
    {
      id: `${stage.id}_l3`,
      title: 'Tổng hợp dạng câu hỏi thi & cách trình bày ăn điểm',
      estimatedMinutes: 15,
      mastery: 'unrated',
      sections: [
        {
          id: `${stage.id}_l3_s1`,
          heading: '1. Chiến lược xử lý cả Trắc nghiệm lẫn Tự luận',
          paragraphs: [
            `Với chặng “${stage.title}”, câu hỏi trắc nghiệm thường kiểm tra tốc độ nhận diện điều kiện sai, trong khi bài tự luận đánh giá khả năng phân tích đầy đủ ý và lấy ví dụ thực tế.`,
          ],
          takeaways: [
            'Với trắc nghiệm: dùng phương pháp loại trừ các đáp án tuyệt đối hóa.',
            'Với tự luận: chia rõ Mở bài (định nghĩa) – Thân bài (2–3 luận điểm + ví dụ) – Kết luận.',
          ],
        },
      ],
      concepts: [
        {
          id: `${stage.id}_l3_c1`,
          term: 'Tiêu chí chấm điểm tự luận',
          formulaOrRule: 'Đúng lý thuyết (40%) + Phân tích logic (40%) + Ví dụ & trình bày (20%)',
          example:
            'Kể cả khi thời gian gấp, hãy gạch rõ các luận điểm chính trước rồi mới viết câu triển khai để giữ trọn khung điểm.',
        },
      ],
      examTraps: [
        {
          id: `${stage.id}_l3_t1`,
          trap: 'Viết lan man quá dài ở phần mở đầu khiến thiếu thời gian cho ví dụ và kết luận.',
          howToAvoid:
            'Giới hạn mở bài trong 2–3 câu đi thẳng vào định nghĩa cốt lõi, dành 70% thời gian cho phần thân bài có dẫn chứng.',
        },
      ],
    },
  ]
}
