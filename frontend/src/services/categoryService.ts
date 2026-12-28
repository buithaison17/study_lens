import { apiClient } from '@/lib/apiClient'

export interface CategoryItem {
  id: string
  slug: string
  name: string
  displayOrder: number
}

let cachedCategories: CategoryItem[] | null = null

export const categoryService = {
  async listCategories(forceRefresh = false): Promise<CategoryItem[]> {
    if (cachedCategories && !forceRefresh) {
      return cachedCategories
    }
    const { data } = await apiClient.get<CategoryItem[]>('/api/v1/categories')
    const list = Array.isArray(data) ? data : []
    if (list.length > 0) {
      cachedCategories = list
    }
    return list
  },
}
