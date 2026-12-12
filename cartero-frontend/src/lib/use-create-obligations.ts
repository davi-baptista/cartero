'use client'

import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { createDebt } from '@/services/debts.service'
import { createReceivable } from '@/services/receivables.service'

type OnCreated = () => void | Promise<void>

function invalidateObligationSummaries(queryClient: QueryClient, personId?: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['budget'] }),
    queryClient.invalidateQueries({ queryKey: ['budget-v2'] }),
    queryClient.invalidateQueries({ queryKey: ['budget-v2-drilldown'] }),
    queryClient.invalidateQueries({ queryKey: ['obligations'] }),
    ...(personId ? [
      queryClient.invalidateQueries({ queryKey: ['persons'] }),
      queryClient.invalidateQueries({ queryKey: ['person-statement', personId] }),
    ] : []),
  ])
}

export function useCreateDebtMutation(onCreated?: OnCreated) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createDebt,
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['debts'] }),
        invalidateObligationSummaries(queryClient, variables.personId),
      ])
      await onCreated?.()
      toast.success('Dívida criada')
    },
    onError: () => toast.error('Erro ao criar dívida — verifique sua conexão e tente novamente'),
  })
}

export function useCreateReceivableMutation(onCreated?: OnCreated) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createReceivable,
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['receivables'] }),
        invalidateObligationSummaries(queryClient, variables.personId),
      ])
      await onCreated?.()
      toast.success('Cobrança criada')
    },
    onError: () => toast.error('Erro ao criar cobrança — verifique sua conexão e tente novamente'),
  })
}
