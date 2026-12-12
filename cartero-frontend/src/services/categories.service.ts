import { api } from '@/lib/api'
import type { Category } from '@/types'

const categoryColors = [
  '#6D5BC0', '#237F75', '#3D78AF', '#397B54',
  '#A65179', '#A85B45', '#9B651F', '#6A5B83',
]

export async function getCategories(): Promise<Category[]> {
  const { data } = await api.get<Category[]>('/categories')
  return data
}

export async function getCategory(id: string): Promise<Category> {
  const { data } = await api.get<Category>(`/categories/${id}`)
  return data
}

export async function createCategory(payload: {
  name: string
  color?: string
  icon?: string
}): Promise<Category> {
  const color = payload.color?.trim() || categoryColors[Math.floor(Math.random() * categoryColors.length)]
  const { data } = await api.post<Category>('/categories', { ...payload, color })
  return data
}

export async function updateCategory(
  id: string,
  payload: Partial<{ name: string; color: string; icon: string | null }>,
): Promise<Category> {
  const { data } = await api.patch<Category>(`/categories/${id}`, payload)
  return data
}

export async function deleteCategory(id: string): Promise<void> {
  await api.delete(`/categories/${id}`)
}
