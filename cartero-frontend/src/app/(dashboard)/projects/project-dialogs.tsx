'use client'

import { type FormEvent, useDeferredValue, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { Check, ChevronDown, Search } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { QueryError } from '@/components/ui/query-error'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { formatCurrency, formatDate } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { assignProjectMovement, findProjectCandidates, projectKeys, saveProject, type Project, type ProjectDetail, type ProjectPurchase, type ProjectRecovery } from '@/services/projects.service'

function errorMessage(error: unknown, fallback: string) {
  const message = isAxiosError(error) ? error.response?.data?.message : undefined
  return typeof message === 'string' ? message : fallback
}

function ProjectFormSheet({ title, description, pending, onClose, children }: {
  title: string
  description: string
  pending: boolean
  onClose: () => void
  children: React.ReactNode
}) {
  return (
    <Sheet open onOpenChange={(open) => { if (!open && !pending) onClose() }}>
      <SheetContent className="gap-0 sm:max-w-[440px]">
        <SheetHeader className="shrink-0 border-b px-5 py-5 pr-12">
          <SheetTitle className="text-lg font-extrabold">{title}</SheetTitle>
          <SheetDescription className="text-sm">{description}</SheetDescription>
        </SheetHeader>
        {children}
      </SheetContent>
    </Sheet>
  )
}

export function ProjectNameSheet({ project, onClose, onSaved }: {
  project?: Project
  onClose: () => void
  onSaved: (project: Project) => void
}) {
  const client = useQueryClient()
  const [name, setName] = useState(project?.name ?? '')
  const save = useMutation({
    mutationFn: () => saveProject(name.trim(), project?.id),
    onSuccess: (saved) => {
      client.setQueryData<Project[]>(projectKeys.list, (current) => project
        ? (current ?? []).map((item) => item.id === saved.id ? saved : item)
        : [saved, ...(current ?? [])])
      void client.invalidateQueries({ queryKey: projectKeys.all })
      toast.success(project ? 'Nome atualizado.' : 'Projeto criado.')
      onSaved(saved)
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (name.trim() && !save.isPending) save.mutate()
  }

  return (
    <ProjectFormSheet title={project ? 'Renomear projeto' : 'Novo projeto'} description={project ? 'Escolha como ele aparece na sua lista.' : 'Dê um nome para reunir suas compras e vendas.'} pending={save.isPending} onClose={onClose}>
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="space-y-2 px-5 py-5">
          <label htmlFor="project-name" className="text-sm font-semibold">Nome do projeto</label>
          <Input id="project-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder="Ex. Setup" required />
          {save.isError && <p role="alert" className="text-sm text-destructive">{errorMessage(save.error, 'Não foi possível salvar o projeto.')}</p>}
        </div>
        <SheetFooter formActions>
          <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={!name.trim() || save.isPending}>{save.isPending ? 'Salvando…' : project ? 'Salvar nome' : 'Criar projeto'}</Button>
        </SheetFooter>
      </form>
    </ProjectFormSheet>
  )
}

export function LinkProjectMovementSheet({ project, purchase, onClose }: {
  project: ProjectDetail
  purchase?: ProjectPurchase
  onClose: () => void
}) {
  const client = useQueryClient()
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const deferredSearch = useDeferredValue(search.trim())
  const kind = purchase ? 'recovery' : undefined
  const candidates = useQuery({
    queryKey: projectKeys.candidates(project.id, deferredSearch, kind),
    queryFn: () => findProjectCandidates(project.id, deferredSearch, kind),
  })
  const existingSales = purchase ? project.recoveries.filter((sale) => (
    sale.appliedToPurchaseId !== purchase.transactionId &&
    sale.title.toLocaleLowerCase('pt-BR').includes(deferredSearch.toLocaleLowerCase('pt-BR'))
  )) : []
  const linkedSales = new Map(existingSales.map((sale) => [sale.transactionId, sale]))
  const purchases = new Map(project.purchases.map((item) => [item.transactionId, item.title]))
  const available = [...existingSales, ...(candidates.data ?? []).filter((movement) => !linkedSales.has(movement.transactionId))]
  const link = useMutation({
    mutationFn: (transactionId: string) => assignProjectMovement({ transactionId, projectId: project.id, purchaseId: purchase?.transactionId }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: projectKeys.all })
      toast.success(purchase ? 'Venda abatida da compra.' : 'Lançamento vinculado.')
      onClose()
    },
  })

  return (
    <ProjectFormSheet
      title={purchase ? 'Abater com venda' : 'Vincular lançamento'}
      description={purchase ? `Escolha a venda que abate o custo de ${purchase.title}.` : `Escolha uma compra ou venda do Extrato para ${project.name}.`}
      pending={link.isPending}
      onClose={onClose}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="relative mx-5 mt-5 mb-3">
          <Search aria-hidden="true" className="absolute inset-y-0 left-3 my-auto size-4 text-muted-foreground" />
          <Input aria-label={purchase ? 'Buscar venda' : 'Buscar lançamento'} className="h-10 pl-9" maxLength={120} placeholder="Buscar pelo título" value={search} onChange={(event) => { setSearch(event.target.value); setSelectedId(null) }} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
          {candidates.isPending && <p role="status" className="py-6 text-sm text-muted-foreground">Buscando lançamentos…</p>}
          {candidates.isError && <QueryError message="Não foi possível buscar os lançamentos." onRetry={() => void candidates.refetch()} />}
          {candidates.isSuccess && available.length === 0 && <p className="py-6 text-sm text-muted-foreground">{purchase ? 'Nenhuma venda disponível para esta compra.' : 'Sem lançamentos disponíveis. Tente buscar outro título.'}</p>}
          <ul className="space-y-1.5">
            {available.map((movement) => {
              const active = movement.transactionId === selectedId
              const existingSale = linkedSales.get(movement.transactionId)
              const previousPurchase = existingSale?.appliedToPurchaseId ? purchases.get(existingSale.appliedToPurchaseId) : null
              return (
                <li key={movement.transactionId}>
                  <button type="button" aria-pressed={active} onClick={() => setSelectedId(movement.transactionId)} className={cn('flex min-h-14 w-full items-center gap-3 rounded-lg border px-3 py-2 text-left outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring', active ? 'border-primary bg-accent/60' : 'border-border')}>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{movement.title}</span>
                      <span className="text-xs text-muted-foreground">{formatDate(movement.date)} · {movement.recovery ? 'Receita' : movement.category}{movement.installmentCount ? ` · ${movement.installmentCount} parcelas` : ''}</span>
                      {existingSale && <span className="block text-xs text-muted-foreground">{previousPurchase ? `Abatida em ${previousPurchase}` : `Em ${project.name}`}</span>}
                    </span>
                    <span className={cn('shrink-0 font-bold tabular-nums', movement.recovery && 'text-receivable')}>{formatCurrency(movement.amount)}</span>
                    {active && <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
        {link.isError && <p role="alert" className="px-5 pb-3 text-sm text-destructive">{errorMessage(link.error, 'Não foi possível vincular o lançamento.')}</p>}
        <SheetFooter formActions>
          <Button variant="outline" disabled={link.isPending} onClick={onClose}>Cancelar</Button>
          <Button disabled={!selectedId || link.isPending} onClick={() => { if (selectedId) link.mutate(selectedId) }}>
            {link.isPending ? 'Salvando…' : purchase ? 'Abater da compra' : 'Vincular ao projeto'}
          </Button>
        </SheetFooter>
      </div>
    </ProjectFormSheet>
  )
}

export function ApplyRecoverySheet({ project, recovery, purchases, onClose }: {
  project: Project
  recovery: ProjectRecovery
  purchases: ProjectPurchase[]
  onClose: () => void
}) {
  const client = useQueryClient()
  const [purchaseId, setPurchaseId] = useState(recovery.appliedToPurchaseId ?? '')
  const save = useMutation({
    mutationFn: () => assignProjectMovement({ transactionId: recovery.transactionId, projectId: project.id, purchaseId: purchaseId || null }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: projectKeys.all })
      toast.success(purchaseId ? 'Venda vinculada à compra.' : 'Venda abatida no total do projeto.')
      onClose()
    },
  })

  return (
    <ProjectFormSheet title="Abater de uma compra" description={recovery.title} pending={save.isPending} onClose={onClose}>
      <form className="flex min-h-0 flex-1 flex-col" onSubmit={(event) => { event.preventDefault(); if (!save.isPending) save.mutate() }}>
        <div className="space-y-5 overflow-y-auto px-5 py-5">
          <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 px-3 py-2.5">
            <span>Valor total da venda</span><strong className="text-receivable tabular-nums">{formatCurrency(recovery.amount)}</strong>
          </div>
          <div className="space-y-2">
            <label htmlFor="apply-project-recovery" className="text-sm font-semibold">Compra que recebe o abatimento</label>
            <div className="relative">
              <select id="apply-project-recovery" value={purchaseId} onChange={(event) => setPurchaseId(event.target.value)} className="h-10 w-full appearance-none rounded-lg border border-input bg-card pl-3 pr-9 outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <option value="">Abater só no total do projeto</option>
                {purchases.filter((purchase) => !purchase.refund).map((purchase) => <option key={purchase.transactionId} value={purchase.transactionId}>{purchase.title} · {formatCurrency(purchase.amount)}</option>)}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-muted-foreground" />
            </div>
          </div>
          {save.isError && <p role="alert" className="text-sm text-destructive">{errorMessage(save.error, 'Não foi possível salvar o abatimento.')}</p>}
        </div>
        <SheetFooter formActions>
          <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Salvando…' : 'Salvar abatimento'}</Button>
        </SheetFooter>
      </form>
    </ProjectFormSheet>
  )
}
