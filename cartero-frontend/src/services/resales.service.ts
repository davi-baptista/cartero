import { api } from '@/lib/api'
import type { Transaction } from '@/types'

type ResaleTransaction = Pick<Transaction, 'id' | 'title' | 'date'> & { amount: string }

export interface ProductResale {
  purchase: ResaleTransaction
  sale: ResaleTransaction | null
  buyer: { id: string; name: string } | null
  cost: string
  profit: string | null
  receivables: { id: string; amount: string; dueDate: string; isPaid: boolean }[]
}

export interface RegisterResalePayload {
  amount: number
  date: string
  personId?: string
  bankId?: string
  buyerName?: string
  installments?: number
  firstDueDate?: string
}

export async function getProductResale(transactionId: string) {
  const { data } = await api.get<ProductResale | null>(`/transactions/${transactionId}/resale`)
  return data
}

export async function registerProductResale(transactionId: string, payload: RegisterResalePayload) {
  await api.post(`/transactions/${transactionId}/resale`, payload)
}
