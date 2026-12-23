import { api } from '@/lib/api'

export interface Project {
  id: string
  name: string
}

export interface ProjectMovement {
  transactionId: string
  title: string
  date: string
  category: string
  installmentCount: number | null
  amount: number
  recovery: boolean
  refund: boolean
}

export interface ProjectPurchase extends ProjectMovement {
  recovered: number
  netCost: number
}

export interface ProjectRecovery extends ProjectMovement {
  received: number
  pending: number
  appliedToPurchaseId: string | null
}

export interface ProjectDetail extends Project {
  totals: { purchases: number; sales: number; received: number; pending: number; netCost: number }
  purchases: ProjectPurchase[]
  recoveries: ProjectRecovery[]
}

export const projectKeys = {
  all: ['projects'] as const,
  list: ['projects', 'list'] as const,
  detail: (id: string) => ['projects', 'detail', id] as const,
  candidates: (id: string, search: string, kind?: 'recovery') => ['projects', 'candidates', id, search, kind] as const,
  assignment: (id: string) => ['projects', 'assignment', id] as const,
}

interface Assignment {
  available: boolean
  projectId: string | null
}

export async function getProjects() {
  return (await api.get<Project[]>('/projects')).data
}

export async function getProject(id: string) {
  return (await api.get<ProjectDetail>(`/projects/${id}`)).data
}

export async function saveProject(name: string, id?: string) {
  const response = id
    ? await api.patch<Project>(`/projects/${id}`, { name })
    : await api.post<Project>('/projects', { name })
  return response.data
}

export async function findProjectCandidates(projectId: string, search: string, kind?: 'recovery') {
  return (await api.get<ProjectMovement[]>(`/projects/${projectId}/candidates`, { params: { search, kind } })).data
}

export async function getProjectAssignment(transactionId: string) {
  return (await api.get<Assignment>(`/projects/transactions/${transactionId}`)).data
}

export async function assignProjectMovement({ transactionId, projectId, purchaseId }: {
  transactionId: string
  projectId: string | null
  purchaseId?: string | null
}) {
  return (await api.put<Assignment>(`/projects/transactions/${transactionId}`, { projectId, purchaseId })).data
}
