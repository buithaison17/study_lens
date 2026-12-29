import {
  ApiClientError,
  apiClient,
  getApiBaseUrl,
  refreshSessionTokens,
  tokenStorage,
  type BackendApiErrorPayload,
} from '@/lib/apiClient'
import type {
  QuizWeaknessAnalysis,
  StudySubject,
} from '@/services/studyService'

export interface RoadmapProgressEvent {
  percent: number
  phase: string
  message: string
  completedSteps: number
  totalSteps: number
}

export type QuizDifficulty = 'basic' | 'medium' | 'advanced'
export type EssayPromptStyle = 'analysis' | 'compare' | 'case'

export interface GeneratedQuizQuestion {
  id: string
  prompt: string
  options: string[]
  correctIndex: number
  explanation: string
  attemptId?: string
}

export interface MissedQuizQuestionInput {
  questionNumber: number
  prompt: string
  options: string[]
  selectedIndex: number
  correctIndex: number
  explanation: string
}

export interface GeneratedEssayExercise {
  id: string
  topicTitle: string
  prompt: string
  structureHint: string
  rubricPoints: string[]
  attemptId?: string
}

export interface WeakEssayItemInput {
  questionNumber: number
  prompt: string
  draft: string
  scorePercent: number
  aiFeedback: string
  missingPoints: string[]
}

export interface EvaluateEssayResult {
  passed: boolean
  scorePercent: number
  feedback: string
  missingPoints: string[]
  suggestedImprovements: string[]
}

export interface AiChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
}

export const courseAiService = {
  async generateRoadmap(input: {
    courseId: string
    syllabusText?: string
    replaceExisting?: boolean
  }): Promise<{ course: StudySubject; summary: string }> {
    const { data } = await apiClient.post<{
      course: StudySubject
      summary: string
    }>(`/api/v1/courses/${encodeURIComponent(input.courseId)}/ai/roadmap`, {
      syllabusText: input.syllabusText,
      replaceExisting: input.replaceExisting ?? true,
    })
    return data
  },

  async generateLessonContent(input: {
    courseId: string
    stageId: string
    lessonId: string
    force?: boolean
  }): Promise<StudySubject> {
    const { data } = await apiClient.post<StudySubject>(
      `/api/v1/courses/${encodeURIComponent(input.courseId)}/ai/stages/${encodeURIComponent(input.stageId)}/lessons/${encodeURIComponent(input.lessonId)}/generate`,
      { force: input.force ?? false },
    )
    return data
  },

  async generateRoadmapStream(
    input: {
      courseId: string
      syllabusText?: string
      replaceExisting?: boolean
    },
    onProgress?: (event: RoadmapProgressEvent) => void,
  ): Promise<{ course: StudySubject; summary: string }> {
    const url = `${getApiBaseUrl()}/api/v1/courses/${encodeURIComponent(input.courseId)}/ai/roadmap/stream`
    const body = JSON.stringify({
      syllabusText: input.syllabusText,
      replaceExisting: input.replaceExisting ?? true,
    })

    const sendRequest = () => {
      const token = tokenStorage.getAccessToken()
      return fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body,
      })
    }

    let response = await sendRequest()
    if (response.status === 401) {
      const refreshed = await refreshSessionTokens()
      if (refreshed) {
        response = await sendRequest()
      }
    }

    if (!response.ok) {
      let errPayload: BackendApiErrorPayload | null = null
      try {
        errPayload = (await response.json()) as BackendApiErrorPayload
      } catch {
        errPayload = null
      }
      throw new ApiClientError(
        response.status,
        errPayload?.code || 'AI_UPSTREAM_ERROR',
        errPayload?.message || 'Không thể tạo lộ trình bằng AI lúc này.',
        errPayload?.fieldErrors,
      )
    }

    if (!response.body) {
      return this.generateRoadmap(input)
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder('utf-8')
    let buffer = ''
    let finalResult: { course: StudySubject; summary: string } | null = null

    const processFrame = (frame: string) => {
      const lines = frame.split(/\r?\n/)
      let eventName = 'message'
      const dataLines: string[] = []
      for (const line of lines) {
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim()
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trim())
        }
      }
      const rawData = dataLines.join('\n')
      if (!rawData) return

      if (eventName === 'progress') {
        try {
          onProgress?.(JSON.parse(rawData) as RoadmapProgressEvent)
        } catch {
          // Ignore malformed intermediate progress frames
        }
      } else if (eventName === 'complete') {
        try {
          finalResult = JSON.parse(rawData) as {
            course: StudySubject
            summary: string
          }
        } catch {
          throw new ApiClientError(
            502,
            'AI_UPSTREAM_ERROR',
            'Dữ liệu lộ trình trả về bị ngắt quãng. Vui lòng thử lại.',
          )
        }
      } else if (eventName === 'error') {
        let err: BackendApiErrorPayload | null = null
        try {
          err = JSON.parse(rawData) as BackendApiErrorPayload
        } catch {
          err = null
        }
        throw new ApiClientError(
          502,
          err?.code || 'AI_UPSTREAM_ERROR',
          err?.message || 'Không thể tạo lộ trình bằng AI lúc này.',
        )
      }
    }

    while (true) {
      const { value, done } = await reader.read()
      if (value) {
        buffer += decoder.decode(value, { stream: !done })
      } else if (done) {
        buffer += decoder.decode()
      }
      const frames = buffer.split(/\r?\n\r?\n/)
      buffer = frames.pop() ?? ''
      for (const frame of frames) {
        if (frame.trim()) processFrame(frame)
        if (finalResult) {
          void reader.cancel().catch(() => {})
          return finalResult
        }
      }
      if (done) {
        if (buffer.trim()) processFrame(buffer)
        break
      }
    }

    if (!finalResult) {
      throw new ApiClientError(
        502,
        'AI_UPSTREAM_ERROR',
        'Kết nối tạo lộ trình bị gián đoạn trước khi hoàn tất. Vui lòng thử lại.',
      )
    }
    return finalResult
  },

  async generateQuiz(input: {
    courseId: string
    stageId?: string
    stageTitle: string
    lessonId?: string
    lessonTitle?: string
    count: number
    difficulty: QuizDifficulty
    reuseQuestionBank?: boolean
  }): Promise<GeneratedQuizQuestion[]> {
    const { data } = await apiClient.post<GeneratedQuizQuestion[]>(
      `/api/v1/courses/${encodeURIComponent(input.courseId)}/ai/quiz`,
      {
        stageId: input.stageId,
        stageTitle: input.stageTitle,
        lessonId: input.lessonId,
        lessonTitle: input.lessonTitle,
        count: input.count,
        difficulty: input.difficulty,
        reuseQuestionBank: input.reuseQuestionBank ?? true,
      },
    )
    return data
  },

  async analyzeQuizWeaknesses(input: {
    courseId: string
    attemptId?: string
    stageTitle: string
    lessonTitle?: string
    missedQuestions: MissedQuizQuestionInput[]
  }): Promise<QuizWeaknessAnalysis> {
    const { data } = await apiClient.post<QuizWeaknessAnalysis>(
      `/api/v1/courses/${encodeURIComponent(input.courseId)}/ai/quiz/analyze`,
      {
        attemptId: input.attemptId,
        stageTitle: input.stageTitle,
        lessonTitle: input.lessonTitle,
        missedQuestions: input.missedQuestions,
      },
    )
    return data
  },

  async generateEssaySet(input: {
    courseId: string
    stageId?: string
    stageTitle: string
    lessonId?: string
    lessonTitle?: string
    count: number
    style: EssayPromptStyle
    reuseQuestionBank?: boolean
  }): Promise<GeneratedEssayExercise[]> {
    const { data } = await apiClient.post<GeneratedEssayExercise[]>(
      `/api/v1/courses/${encodeURIComponent(input.courseId)}/ai/essays`,
      {
        stageId: input.stageId,
        stageTitle: input.stageTitle,
        lessonId: input.lessonId,
        lessonTitle: input.lessonTitle,
        count: input.count,
        style: input.style,
        reuseQuestionBank: input.reuseQuestionBank ?? true,
      },
    )
    return data
  },

  async analyzeEssayWeaknesses(input: {
    courseId: string
    attemptId?: string
    stageTitle: string
    lessonTitle?: string
    weakItems: WeakEssayItemInput[]
  }): Promise<QuizWeaknessAnalysis> {
    const { data } = await apiClient.post<QuizWeaknessAnalysis>(
      `/api/v1/courses/${encodeURIComponent(input.courseId)}/ai/essays/analyze`,
      {
        attemptId: input.attemptId,
        stageTitle: input.stageTitle,
        lessonTitle: input.lessonTitle,
        weakItems: input.weakItems,
      },
    )
    return data
  },

  async evaluateEssayWithAi(input: {
    courseId: string
    prompt: string
    rubricPoints: string[]
    draft: string
    checkedIndices: number[]
  }): Promise<EvaluateEssayResult> {
    const { data } = await apiClient.post<EvaluateEssayResult>(
      `/api/v1/courses/${encodeURIComponent(input.courseId)}/ai/essays/evaluate`,
      {
        prompt: input.prompt,
        rubricPoints: input.rubricPoints,
        draft: input.draft,
        checkedIndices: input.checkedIndices,
      },
    )
    return data
  },

  evaluateEssayAnswer(input: {
    draft: string
    rubricPoints: string[]
    checkedCount: number
  }): { passed: boolean; feedback: string } {
    const wordCount = input.draft.trim().split(/\s+/).filter(Boolean).length
    const missing = input.rubricPoints.length - input.checkedCount

    if (wordCount === 0) {
      return {
        passed: false,
        feedback:
          'Bạn chưa viết nội dung cho câu này. Hãy ôn lại lý thuyết nền tảng và phác ít nhất dàn ý 3 phần (Mở bài – Thân bài – Kết luận).',
      }
    }
    if (wordCount < 20) {
      return {
        passed: false,
        feedback: `Bài viết còn ngắn (${wordCount} từ). Cần bổ sung giải thích nguyên nhân – kết quả và ít nhất 1 ví dụ minh họa cụ thể.`,
      }
    }
    if (missing > 1) {
      return {
        passed: false,
        feedback: `Bài viết (${wordCount} từ) mới đạt ${input.checkedCount}/${input.rubricPoints.length} ý trọng tâm. Cần bổ sung thêm ${missing} ý còn thiếu trong khung chấm điểm.`,
      }
    }
    return {
      passed: true,
      feedback: `Đạt yêu cầu! Bài viết (${wordCount} từ) bao phủ ${input.checkedCount}/${input.rubricPoints.length} ý trọng tâm, lập luận rõ ràng.`,
    }
  },

  async askTutor(input: {
    courseId: string
    question: string
    stageId?: string
    lessonId?: string
    history?: { role: 'user' | 'assistant'; content: string }[]
  }): Promise<{ answer: string; citedDocuments: string[] }> {
    const { data } = await apiClient.post<{
      answer: string
      citedDocuments: string[]
    }>(`/api/v1/courses/${encodeURIComponent(input.courseId)}/ai/tutor`, {
      question: input.question,
      stageId: input.stageId,
      lessonId: input.lessonId,
      history: input.history,
    })
    return data
  },
}
