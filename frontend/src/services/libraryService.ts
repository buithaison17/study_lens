import { apiClient } from '@/lib/apiClient'
import type { StudySubject } from '@/services/studyService'

export interface CommunityCourse {
  id: string
  name: string
  categoryId?: string
  category: string
  summary: string
  authorName: string
  stages: string[]
  quizCount: number
  essayCount: number
  learnersCount: number
  isHot: boolean
  createdAt: string
}

interface PublicCourseDto {
  id: string
  name: string
  categoryId?: string
  categoryName: string
  summary: string
  authorName: string
  stages: string[]
  quizCount: number
  essayCount: number
  learnersCount: number
  createdAt: string
}

function mapDto(dto: PublicCourseDto): CommunityCourse {
  return {
    id: dto.id,
    name: dto.name,
    categoryId: dto.categoryId,
    category: dto.categoryName || 'Khác',
    summary: dto.summary,
    authorName: dto.authorName,
    stages: dto.stages ?? [],
    quizCount: dto.quizCount ?? 0,
    essayCount: dto.essayCount ?? 0,
    learnersCount: dto.learnersCount ?? 1,
    isHot: (dto.learnersCount ?? 1) >= 2,
    createdAt: dto.createdAt || new Date().toISOString(),
  }
}

export function formatLearnersCount(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}k`
  }
  return String(count)
}

export const libraryService = {
  async listPublicCourses(params?: {
    q?: string
    categoryId?: string
  }): Promise<CommunityCourse[]> {
    const search = new URLSearchParams()
    if (params?.q?.trim()) search.set('q', params.q.trim())
    if (params?.categoryId) search.set('categoryId', params.categoryId)
    const qs = search.toString()
    const { data } = await apiClient.get<PublicCourseDto[]>(
      `/api/v1/courses/public${qs ? `?${qs}` : ''}`,
    )
    return Array.isArray(data) ? data.map(mapDto) : []
  },

  async cloneCourse(courseId: string): Promise<StudySubject> {
    const { data } = await apiClient.post<StudySubject>(
      `/api/v1/courses/${encodeURIComponent(courseId)}/clone`,
    )
    return data
  },
}
