'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState, useSyncExternalStore } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDownLeft, FolderKanban, FolderPlus, Link2, Pencil, Plus, Receipt, Unlink2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ContextHeading } from '@/components/ui/context-heading'
import { QueryError } from '@/components/ui/query-error'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatCurrency, formatDate } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/auth-provider'
import { assignProjectMovement, getProject, getProjects, projectKeys, type Project, type ProjectDetail, type ProjectPurchase, type ProjectRecovery } from '@/services/projects.service'
import { ApplyRecoverySheet, LinkProjectMovementSheet, ProjectNameSheet } from './project-dialogs'

function ProjectLoading() {
  return <div role="status" className="py-14 text-center text-sm text-muted-foreground">Carregando projetos…</div>
}

function ProjectSelector({ projects, selected, onSelect }: {
  projects: Project[]
  selected: Project
  onSelect: (id: string) => void
}) {
  return (
    <Select value={selected.id} onValueChange={(id) => { if (id) onSelect(id) }}>
      <SelectTrigger aria-label="Trocar projeto" className="min-w-0 max-w-full gap-2 bg-card px-3 data-[size=default]:h-10 sm:max-w-80">
        <FolderKanban aria-hidden="true" className="text-primary" />
        <SelectValue className="min-w-0"><span className="truncate">{selected.name}</span></SelectValue>
      </SelectTrigger>
      <SelectContent align="start" alignItemWithTrigger={false} className="max-h-72 min-w-44">
        {projects.map((project) => <SelectItem key={project.id} value={project.id} label={project.name} className="min-h-9"><span className="truncate">{project.name}</span></SelectItem>)}
      </SelectContent>
    </Select>
  )
}

function ProjectSummary({ totals }: { totals: ProjectDetail['totals'] }) {
  const stats = [
    { label: 'Compras', amount: totals.purchases },
    { label: 'Total em vendas', amount: totals.sales, className: 'text-receivable' },
  ]

  return (
    <section aria-label="Resumo do projeto" className="overflow-hidden rounded-2xl border border-border bg-card">
      <dl className="grid grid-cols-2 gap-px bg-border sm:grid-cols-3">
        {stats.map(({ label, amount, className }) => (
          <div key={label} className="min-w-0 content-center bg-card px-4 py-4 sm:px-6">
            <dt className="text-sm font-semibold text-muted-foreground">{label}</dt>
            <dd className={cn('mt-1 text-lg font-extrabold tracking-tight tabular-nums sm:text-2xl', className)}>{formatCurrency(amount)}</dd>
          </div>
        ))}
        <div className="col-span-2 min-w-0 bg-[var(--metric)] px-4 py-4 text-[var(--metric-foreground)] sm:col-span-1 sm:px-6">
          <dt className="text-sm font-semibold text-[var(--metric-muted)]">Custo líquido</dt>
          <dd className="mt-1 text-2xl font-extrabold tracking-tight tabular-nums sm:text-3xl">{formatCurrency(totals.netCost)}</dd>
        </div>
      </dl>
    </section>
  )
}

function PurchaseList({ project, onApply, onUnlink, saving }: {
  project: ProjectDetail
  onApply: (purchase: ProjectPurchase) => void
  onUnlink: (id: string) => void
  saving: boolean
}) {
  const applied = new Map<string, ProjectRecovery[]>()
  for (const sale of project.recoveries) {
    if (!sale.appliedToPurchaseId) continue
    const group = applied.get(sale.appliedToPurchaseId) ?? []
    group.push(sale)
    applied.set(sale.appliedToPurchaseId, group)
  }

  return (
    <section aria-labelledby="project-purchases" className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="border-b border-border px-4 py-3.5 sm:px-5">
        <h3 id="project-purchases" className="text-base font-extrabold">Compras</h3>
      </div>
      {project.purchases.length === 0 && <p className="px-4 py-5 text-sm text-muted-foreground sm:px-5">Nenhuma compra vinculada.</p>}
      <ul className="divide-y divide-border">
        {project.purchases.map((purchase) => {
          const sales = applied.get(purchase.transactionId) ?? []
          return (
            <li key={purchase.transactionId} className="px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <span className="hidden size-9 shrink-0 place-items-center rounded-lg bg-muted/70 text-muted-foreground sm:grid"><Receipt aria-hidden="true" className="size-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold break-words">{purchase.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{formatDate(purchase.date)} · {purchase.refund ? 'Estorno' : purchase.category}{purchase.installmentCount ? ` · ${purchase.installmentCount} parcelas` : ''}</p>
                </div>
                <div className="shrink-0 text-right text-sm font-extrabold tabular-nums">{formatCurrency(purchase.amount)}</div>
                <div className="flex shrink-0 items-center">
                  {!purchase.refund && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      title="Abater com venda"
                      aria-label={`Abater ${purchase.title} com uma venda`}
                      disabled={saving}
                      onClick={() => onApply(purchase)}
                    >
                      <Link2 aria-hidden="true" />
                    </Button>
                  )}
                  <Button aria-label={`Desvincular ${purchase.title} do projeto`} title="Desvincular do projeto" variant="ghost" size="icon-sm" disabled={saving} onClick={() => onUnlink(purchase.transactionId)}><Unlink2 aria-hidden="true" /></Button>
                </div>
              </div>
              {sales.length > 0 && (
                <dl className="mt-3 space-y-2 border-l-2 border-primary/30 pl-3 text-xs sm:ml-12 sm:pl-4">
                  {sales.map((sale) => (
                    <div key={sale.transactionId} className="flex items-start justify-between gap-3">
                      <dt className="min-w-0 text-muted-foreground">{sale.title}</dt>
                      <dd className="shrink-0 font-bold text-receivable tabular-nums">− {formatCurrency(sale.amount)}</dd>
                    </div>
                  ))}
                  <div className="flex items-center justify-between gap-3 border-t border-border pt-2">
                    <dt className="font-semibold">Custo líquido</dt>
                    <dd className="font-extrabold tabular-nums">{formatCurrency(purchase.netCost)}</dd>
                  </div>
                </dl>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function RecoveryList({ project, onApply, onUnlink, saving }: {
  project: ProjectDetail
  onApply: (recovery: ProjectRecovery) => void
  onUnlink: (id: string) => void
  saving: boolean
}) {
  const purchaseNames = new Map(project.purchases.map((purchase) => [purchase.transactionId, purchase.title]))
  const canApply = project.purchases.some((purchase) => !purchase.refund)
  return (
    <section aria-labelledby="project-recoveries" className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="border-b border-border px-4 py-3.5 sm:px-5">
        <h3 id="project-recoveries" className="text-base font-extrabold">Vendas e recuperações</h3>
      </div>
      {project.recoveries.length === 0 && <p className="px-4 py-5 text-sm text-muted-foreground sm:px-5">Nenhum valor a recuperar ainda.</p>}
      <ul className="divide-y divide-border">
        {project.recoveries.map((sale) => {
          const purchase = sale.appliedToPurchaseId ? purchaseNames.get(sale.appliedToPurchaseId) : undefined
          const action = purchase ? 'Alterar abatimento' : 'Abater de uma compra'
          return (
            <li key={sale.transactionId} className="flex items-center gap-2.5 px-4 py-3.5 sm:gap-3 sm:px-5">
              <span className="hidden size-9 shrink-0 place-items-center rounded-lg bg-receivable/10 text-receivable sm:grid"><ArrowDownLeft aria-hidden="true" className="size-4" /></span>
              <div className="min-w-0 flex-1">
                <p className="font-bold break-words">{sale.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{formatDate(sale.date)}</p>
                {purchase && <p className="mt-0.5 text-xs text-muted-foreground">Abatida em <span className="font-semibold text-foreground">{purchase}</span></p>}
              </div>
              <p className="shrink-0 text-right text-sm font-extrabold text-receivable tabular-nums">+ {formatCurrency(sale.amount)}</p>
              <div className="flex shrink-0 items-center">
                {canApply && (
                  <Button type="button" variant="ghost" size="icon-sm" title={action} aria-label={`${action} (${sale.title})`} disabled={saving} onClick={() => onApply(sale)}>
                    <Link2 aria-hidden="true" />
                  </Button>
                )}
                <Button aria-label={`Desvincular ${sale.title} do projeto`} title="Desvincular do projeto" variant="ghost" size="icon-sm" disabled={saving} onClick={() => onUnlink(sale.transactionId)}><Unlink2 aria-hidden="true" /></Button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function ProjectWorkspace({ project, projects, onSelect }: {
  project: ProjectDetail
  projects: Project[]
  onSelect: (id: string) => void
}) {
  const client = useQueryClient()
  const [dialog, setDialog] = useState<'rename' | 'link' | { recovery: ProjectRecovery } | { purchase: ProjectPurchase } | null>(null)
  const unlink = useMutation({
    mutationFn: (transactionId: string) => assignProjectMovement({ projectId: null, transactionId }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: projectKeys.all })
      toast.success('Lançamento desvinculado.')
    },
    onError: () => toast.error('Não foi possível desvincular o lançamento.'),
  })
  const hasMovements = project.purchases.length > 0 || project.recoveries.length > 0
  const close = () => setDialog(null)

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 max-w-full items-center gap-2">
          <h2 className="sr-only">{project.name}</h2>
          <ProjectSelector projects={projects} selected={project} onSelect={onSelect} />
          <Button variant="ghost" size="icon-sm" aria-label="Renomear projeto" onClick={() => setDialog('rename')}><Pencil aria-hidden="true" /></Button>
        </div>
        <Button variant="outline" onClick={() => setDialog('link')}><Link2 aria-hidden="true" /> Vincular lançamento</Button>
      </div>
      <ProjectSummary totals={project.totals} />
      {hasMovements ? (
        <>
          <PurchaseList project={project} onApply={(purchase) => setDialog({ purchase })} onUnlink={unlink.mutate} saving={unlink.isPending} />
          <RecoveryList project={project} onApply={(recovery) => setDialog({ recovery })} onUnlink={unlink.mutate} saving={unlink.isPending} />
        </>
      ) : (
        <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-10 text-center">
          <p className="font-bold">Nenhum lançamento vinculado</p>
          <p className="mt-1 text-sm text-muted-foreground">Adicione uma compra ou venda do seu Extrato para começar.</p>
        </div>
      )}
      {dialog === 'rename' && <ProjectNameSheet project={project} onClose={close} onSaved={close} />}
      {dialog === 'link' && <LinkProjectMovementSheet project={project} onClose={close} />}
      {dialog && typeof dialog === 'object' && ('recovery' in dialog
        ? <ApplyRecoverySheet project={project} recovery={dialog.recovery} purchases={project.purchases} onClose={close} />
        : <LinkProjectMovementSheet project={project} purchase={dialog.purchase} onClose={close} />)}
    </div>
  )
}

function subscribeToProjectStorage(onChange: () => void) {
  window.addEventListener('storage', onChange)
  return () => window.removeEventListener('storage', onChange)
}

function readLastProject(key: string | null) {
  try {
    return key ? localStorage.getItem(key) : null
  } catch {
    return null
  }
}

function rememberProject(key: string | null, id: string) {
  if (!key || !id) return
  try {
    localStorage.setItem(key, id)
  } catch {
    // A URL continua selecionando o projeto se o navegador bloquear o armazenamento.
  }
}

function ProjectsPageContent() {
  const router = useRouter()
  const params = useSearchParams()
  const { user } = useAuth()
  const [creating, setCreating] = useState(false)
  const projects = useQuery({ queryKey: projectKeys.list, queryFn: getProjects })
  const requestedId = params.get('projectId')
  const storageKey = user ? `cartero:last-project:${user.id}` : null
  const lastProjectId = useSyncExternalStore(subscribeToProjectStorage, () => readLastProject(storageKey), () => null)
  const selected = projects.data?.find((project) => project.id === requestedId)
    ?? projects.data?.find((project) => project.id === lastProjectId)
    ?? projects.data?.[0]
  const selectedId = selected?.id ?? ''
  const details = useQuery({ queryKey: projectKeys.detail(selectedId), queryFn: () => getProject(selectedId), enabled: Boolean(selectedId), staleTime: 0 })

  useEffect(() => {
    rememberProject(storageKey, selectedId)
  }, [storageKey, selectedId])

  function selectProject(id: string) {
    rememberProject(storageKey, id)
    router.replace(`/projects?projectId=${encodeURIComponent(id)}`, { scroll: false })
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <ContextHeading
        level={1}
        title="Projetos"
        description="Compras, vendas e custo líquido por projeto."
        infoLabel="Sobre Projetos"
        infoContent="Vincule compras e vendas a um projeto. O custo líquido desconta o valor total das vendas, inclusive as parcelas em aberto. Use o ícone de vínculo na compra para ver quanto aquela troca custou."
        actions={<Button onClick={() => setCreating(true)}><Plus aria-hidden="true" /> Novo projeto</Button>}
      />

      {projects.isPending && <ProjectLoading />}
      {projects.isError && <QueryError message="Não foi possível carregar os projetos." onRetry={() => void projects.refetch()} />}
      {projects.data?.length === 0 && (
        <div className="rounded-2xl border border-border bg-card px-6 py-14 text-center">
          <span className="mx-auto mb-3 grid size-11 place-items-center rounded-xl bg-accent text-primary"><FolderPlus aria-hidden="true" className="size-5" /></span>
          <h2 className="text-lg font-extrabold">Crie seu primeiro projeto</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">Reúna os lançamentos de um upgrade, uma viagem ou uma reforma.</p>
        </div>
      )}
      {selected && (
        <div>
          {!details.data && <ProjectSelector projects={projects.data ?? []} selected={selected} onSelect={selectProject} />}
          {details.isPending && <ProjectLoading />}
          {details.isError && <QueryError message="Não foi possível carregar este projeto." onRetry={() => void details.refetch()} />}
          {details.data && <ProjectWorkspace key={details.data.id} project={details.data} projects={projects.data ?? []} onSelect={selectProject} />}
        </div>
      )}
      {creating && <ProjectNameSheet onClose={() => setCreating(false)} onSaved={(project) => { setCreating(false); selectProject(project.id) }} />}
    </div>
  )
}

export default function ProjectsPage() {
  return <Suspense fallback={<ProjectLoading />}><ProjectsPageContent /></Suspense>
}
