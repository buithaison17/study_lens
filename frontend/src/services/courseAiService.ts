import { apiClient } from '@/lib/apiClient'
import type { StudySubject } from '@/services/studyService'

export type QuizDifficulty = 'basic' | 'medium' | 'advanced'
export type EssayPromptStyle = 'analysis' | 'compare' | 'case'

export interface GeneratedQuizQuestion {
  id: string
  prompt: string
  options: string[]
  correctIndex: number
  explanation: string
}

export interface GeneratedEssayExercise {
  id: string
  topicTitle: string
  prompt: string
  structureHint: string
  rubricPoints: string[]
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

  async generateQuiz(input: {
    courseId: string
    stageId?: string
    stageTitle: string
    count: number
    difficulty: QuizDifficulty
  }): Promise<GeneratedQuizQuestion[]> {
    const { data } = await apiClient.post<GeneratedQuizQuestion[]>(
      `/api/v1/courses/${encodeURIComponent(input.courseId)}/ai/quiz`,
      {
        stageId: input.stageId,
        stageTitle: input.stageTitle,
        count: input.count,
        difficulty: input.difficulty,
      },
    )
    return data
  },

  async generateEssaySet(input: {
    courseId: string
    stageId?: string
    stageTitle: string
    count: number
    style: EssayPromptStyle
  }): Promise<GeneratedEssayExercise[]> {
    const { data } = await apiClient.post<GeneratedEssayExercise[]>(
      `/api/v1/courses/${encodeURIComponent(input.courseId)}/ai/essays`,
      {
        stageId: input.stageId,
        stageTitle: input.stageTitle,
        count: input.count,
        style: input.style,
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
