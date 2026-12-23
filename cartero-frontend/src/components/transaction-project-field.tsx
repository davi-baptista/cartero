'use client'

import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { toast } from 'sonner'
import { DetailRow } from '@/components/ui/detail-drawer'
import { assignProjectMovement, getProjectAssignment, getProjects, projectKeys } from '@/services/projects.service'

export function TransactionProjectField({ transactionId }: { transactionId: string }) {
  const client = useQueryClient()
  const assignment = useQuery({ queryKey: projectKeys.assignment(transactionId), queryFn: () => getProjectAssignment(transactionId) })
  const projects = useQuery({ queryKey: projectKeys.list, queryFn: getProjects, enabled: assignment.data?.available === true })
  const save = useMutation({
    mutationFn: (projectId: string | null) => assignProjectMovement({ transactionId, projectId }),
    onSuccess: (data) => {
      client.setQueryData(projectKeys.assignment(transactionId), data)
      void client.invalidateQueries({ queryKey: projectKeys.all })
      toast.success(data.projectId ? 'Lançamento vinculado ao projeto.' : 'Lançamento removido do projeto.')
    },
    onError: () => toast.error('Não foi possível alterar o projeto deste lançamento.'),
  })

  if (!assignment.data?.available && !assignment.isError) return null

  let control = <span className="text-muted-foreground">Carregando…</span>
  if (assignment.isError) {
    control = <button type="button" className="text-primary underline-offset-4 hover:underline" onClick={() => void assignment.refetch()}>Tentar carregar</button>
  } else if (projects.isError) {
    control = <button type="button" className="text-primary underline-offset-4 hover:underline" onClick={() => void projects.refetch()}>Tentar carregar</button>
  } else if (projects.data?.length === 0) {
    control = <Link className="text-primary underline-offset-4 hover:underline" href="/projects">Criar projeto</Link>
  } else if (projects.data) {
    control = (
      <span className="relative inline-flex min-w-0 items-center">
        <select
          aria-label="Projeto do lançamento"
          className="max-w-48 appearance-none truncate rounded-md border border-input bg-card py-1.5 pl-2 pr-7 text-sm font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
          value={assignment.data?.projectId ?? ''}
          disabled={save.isPending}
          onChange={(event) => save.mutate(event.target.value || null)}
        >
          <option value="">Sem projeto</option>
          {projects.data.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
        </select>
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2 size-3.5 text-muted-foreground" />
      </span>
    )
  }

  return <dl className="border-t border-border px-5"><DetailRow label="Projeto">{control}</DetailRow></dl>
}
