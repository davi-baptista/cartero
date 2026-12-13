'use client'

import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ArrowDownLeft, ArrowUpRight, ChevronRight, CircleAlert, Wallet, type LucideIcon } from 'lucide-react'
import { BudgetDrilldownDrawer } from '@/components/budget-drilldown-drawer'
import { useMonthPeriod } from '@/components/month-nav'
import { Button } from '@/components/ui/button'
import { ContextHeading } from '@/components/ui/context-heading'
import { QueryError } from '@/components/ui/query-error'
import { Skeleton } from '@/components/ui/skeleton'
import { formatCurrency } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { getBudgetV2 } from '@/services/budget.service'
import { BudgetV2PeriodPreset, type BudgetV2Response } from '@/types/budget-v2'
import { BudgetV2DrilldownBucket } from '@/types/budget-v2-drilldown'

const REALIZED_INFLOW_ROWS = [
  ['manualIncome', 'Rendas'],
  ['receivableReceipts', 'Recebimentos'],
  ['personSettlementInflows', 'Acertos recebidos'],
] as const

const REALIZED_OUTFLOW_ROWS = [
  ['manualDirectTransactions', 'Gastos diretos'],
  ['debtDirectSettlements', 'Dívidas quitadas'],
  ['invoiceSettlements', 'Pagamento de faturas'],
  ['personSettlementDirectOutflows', 'Acertos pagos'],
] as const

const BUCKET_BY_ROW_KEY: Record<string, BudgetV2DrilldownBucket> = {
  manualIncome: BudgetV2DrilldownBucket.MANUAL_INCOME,
  receivableReceipts: BudgetV2DrilldownBucket.RECEIVABLE_RECEIPTS,
  personSettlementInflows: BudgetV2DrilldownBucket.PERSON_SETTLEMENT_INFLOW,
  manualDirectTransactions: BudgetV2DrilldownBucket.DIRECT_EXPENSES,
  debtDirectSettlements: BudgetV2DrilldownBucket.DEBT_DIRECT_SETTLEMENTS,
  invoiceSettlements: BudgetV2DrilldownBucket.INVOICE_SETTLEMENTS,
  personSettlementDirectOutflows: BudgetV2DrilldownBucket.PERSON_SETTLEMENT_DIRECT_OUTFLOW,
}

function formatBudgetMoney(value: string) {
  // Conversão exclusivamente para apresentação; nenhum valor é recalculado.
  return formatCurrency(Number(value))
}

function isZero(value: string) {
  return Number(value) === 0
}

function CashFlowLine({
  icon: Icon,
  label,
  value,
  pending,
  iconClassName,
}: {
  icon: LucideIcon
  label: string
  value: string
  pending: string
  iconClassName: string
}) {
  return (
    <div className="flex items-center gap-3 py-4 sm:gap-4">
      <Icon className={cn('size-10 shrink-0 rounded-xl p-2.5', iconClassName)} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">{label}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{formatBudgetMoney(pending)} em aberto</p>
      </div>
      <p className="max-w-[48%] wrap-anywhere text-right text-lg font-extrabold tracking-tight tabular-nums sm:text-xl">{formatBudgetMoney(value)}</p>
    </div>
  )
}

function DetailRows({
  rows,
  empty,
  onRowClick,
}: {
  rows: readonly (readonly [string, string, BudgetV2DrilldownBucket])[]
  empty: string
  onRowClick: (bucket: BudgetV2DrilldownBucket) => void
}) {
  return rows.length > 0 ? (
    <div className="divide-y divide-border/70 border-y border-border/70">
      {rows.map(([value, label, bucket]) => (
        <button
          className="group flex w-full cursor-pointer items-center justify-between gap-4 rounded-md px-2 py-2.5 text-left outline-none transition-colors hover:bg-muted/55 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          key={label}
          onClick={() => onRowClick(bucket)}
          type="button"
        >
          <span className="flex min-w-0 items-center gap-1 text-sm text-foreground">
            <span className="truncate">{label}</span>
            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/70" aria-hidden="true" />
          </span>
          <span className="shrink-0 text-sm font-medium tabular-nums text-foreground">{value}</span>
        </button>
      ))}
    </div>
  ) : (
    <p className="rounded-lg border border-dashed border-border px-3 py-3 text-sm text-muted-foreground">
      {empty}
    </p>
  )
}

function CompositionGroup({
  label,
  rows,
  empty,
  onRowClick,
}: {
  label: string
  rows: readonly (readonly [string, string, BudgetV2DrilldownBucket])[]
  empty: string
  onRowClick: (bucket: BudgetV2DrilldownBucket) => void
}) {
  return (
    <div className="space-y-2">
      <h4 className="text-xs font-medium text-muted-foreground">{label}</h4>
      <DetailRows rows={rows} empty={empty} onRowClick={onRowClick} />
    </div>
  )
}

function CompositionColumn({
  title,
  registeredRows,
  openRows,
  registeredEmpty,
  onRowClick,
}: {
  title: string
  registeredRows: readonly (readonly [string, string, BudgetV2DrilldownBucket])[]
  openRows: readonly (readonly [string, string, BudgetV2DrilldownBucket])[]
  registeredEmpty: string
  onRowClick: (bucket: BudgetV2DrilldownBucket) => void
}) {
  return (
    <div className="space-y-4 rounded-2xl border bg-card p-4 sm:p-5">
      <h3 className="text-base font-semibold">{title}</h3>
      <CompositionGroup
        label="Registrado no período"
        rows={registeredRows}
        empty={registeredEmpty}
        onRowClick={onRowClick}
      />
      <CompositionGroup label="A vencer no período" rows={openRows} empty="Nenhum valor a vencer." onRowClick={onRowClick} />
    </div>
  )
}

function Composition({
  budget,
  onRowClick,
}: {
  budget: BudgetV2Response
  onRowClick: (bucket: BudgetV2DrilldownBucket) => void
}) {
  const realized = budget.composition.realized
  const upcoming = budget.composition.upcoming
  const realizedInflowRows = REALIZED_INFLOW_ROWS.filter(([key]) => !isZero(realized[key]))
    .map(([key, label]) => [formatBudgetMoney(realized[key]), label, BUCKET_BY_ROW_KEY[key]] as const)
  const realizedOutflowRows = REALIZED_OUTFLOW_ROWS.filter(([key]) => !isZero(realized[key]))
    .map(([key, label]) => [formatBudgetMoney(realized[key]), label, BUCKET_BY_ROW_KEY[key]] as const)

  return (
    <section aria-labelledby="composition-title" className="space-y-3">
      <div>
        <h2 className="text-xl font-extrabold tracking-tight" id="composition-title">De onde vêm os valores</h2>
      </div>
      <div className="grid gap-x-4 gap-y-7 sm:grid-cols-2 sm:gap-4">
        <CompositionColumn
          title="Entradas"
          registeredRows={realizedInflowRows}
          openRows={isZero(upcoming.receivables)
            ? []
            : [[formatBudgetMoney(upcoming.receivables), 'Recebíveis', BudgetV2DrilldownBucket.UPCOMING_RECEIVABLES]]}
          registeredEmpty="Nenhuma entrada registrada no período."
          onRowClick={onRowClick}
        />
        <CompositionColumn
          title="Saídas"
          registeredRows={realizedOutflowRows}
          openRows={[
            ...(!isZero(upcoming.invoices)
              ? [[formatBudgetMoney(upcoming.invoices), 'Faturas', BudgetV2DrilldownBucket.UPCOMING_INVOICES] as const]
              : []),
            ...(!isZero(upcoming.debts)
              ? [[formatBudgetMoney(upcoming.debts), 'Dívidas', BudgetV2DrilldownBucket.UPCOMING_DEBTS] as const]
              : []),
          ]}
          registeredEmpty="Nenhuma saída registrada no período."
          onRowClick={onRowClick}
        />
      </div>
    </section>
  )
}

function LoadingState() {
  return (
    <div className="space-y-6" aria-label="Carregando orçamento" role="status">
      <div className="space-y-2">
        <Skeleton className="h-7 w-36" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Skeleton className="h-52 rounded-2xl" />
        <Skeleton className="h-52 rounded-2xl" />
      </div>
      <Skeleton className="h-80 rounded-xl" />
      <Skeleton className="h-32 rounded-xl" />
    </div>
  )
}

function Overdue({
  budget,
  onRowClick,
}: {
  budget: BudgetV2Response
  onRowClick: (bucket: BudgetV2DrilldownBucket) => void
}) {
  const hasOverdue = !isZero(budget.pending.overdue.inflow) || !isZero(budget.pending.overdue.outflow)
  const rows = [
    [budget.pending.overdue.inflow, 'A receber vencido', BudgetV2DrilldownBucket.OVERDUE_RECEIVABLES],
    [budget.pending.overdue.outflow, 'A pagar vencido', BudgetV2DrilldownBucket.OVERDUE_OUTFLOWS],
  ] as const

  return (
    <section aria-labelledby="overdue-title" className={cn('space-y-3 sm:w-1/2', hasOverdue && 'rounded-2xl border border-destructive/15 bg-destructive/5 p-4 sm:p-5')}>
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold" id="overdue-title">
          Vencidos
          {hasOverdue && <CircleAlert className="size-4 text-destructive" aria-hidden="true" />}
        </h2>
      </div>
      {hasOverdue ? (
        <DetailRows
          rows={rows.filter(([value]) => !isZero(value)).map(([value, label, bucket]) => [formatBudgetMoney(value), label, bucket] as const)}
          empty="Nenhum valor vencido."
          onRowClick={onRowClick}
        />
      ) : (
        <p className="rounded-lg border border-dashed border-border px-3 py-3 text-sm text-muted-foreground">
          Nenhum valor vencido.
        </p>
      )}
    </section>
  )
}

function BudgetContent({
  budget,
  allTime,
  onAllTimeChange,
  onRowClick,
}: {
  budget: BudgetV2Response
  allTime: boolean
  onAllTimeChange: () => void
  onRowClick: (bucket: BudgetV2DrilldownBucket) => void
}) {
  const balanceTone = budget.realized.balance.startsWith('-')
    ? 'negative'
    : isZero(budget.realized.balance) ? 'neutral' : 'positive'

  return (
    <div className="space-y-5 sm:space-y-7">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <ContextHeading
          className="min-w-min flex-1"
          level={1}
          title="Orçamento"
          description="Veja o que entrou, o que saiu e o que ainda está em aberto."
          infoLabel="Sobre Orçamento"
          infoContent="Veja entradas e saídas registradas, valores pendentes e o resultado após essas pendências. Alterne entre o mês selecionado e o período completo para mudar o recorte."
          descriptionClassName="mt-2 max-w-2xl"
        />
        <Button type="button" variant="default" size="lg" className="shrink-0" onClick={onAllTimeChange}>
          {allTime ? 'Ver visão mensal' : 'Ver período completo'}
        </Button>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section aria-labelledby="budget-balance-title" className="metric-surface min-w-0 rounded-2xl p-5 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <h2 id="budget-balance-title" className="text-base font-bold sm:text-lg">Balanço registrado</h2>
            <Wallet className="size-9 shrink-0 rounded-lg bg-white/10 p-2 text-[var(--chart-1)]" aria-hidden="true" />
          </div>
          <p className={cn(
            'mt-5 wrap-anywhere text-4xl leading-none font-extrabold tracking-[-0.04em] tabular-nums sm:text-5xl',
            balanceTone === 'positive' && 'text-[var(--metric-positive)]',
            balanceTone === 'negative' && 'text-[var(--metric-negative)]',
          )}>
            {formatBudgetMoney(budget.realized.balance)}
          </p>
          <div className="mt-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-white/18 pt-4">
            <p className="text-sm text-[var(--metric-muted)]">Resultado após pendências</p>
            <p className="text-lg font-extrabold tabular-nums">{formatBudgetMoney(budget.resultAfterPending)}</p>
          </div>
        </section>

        <section aria-labelledby="budget-movement-title" className="min-w-0 rounded-2xl border bg-card px-4 py-4 sm:px-6 sm:py-5">
          <h2 id="budget-movement-title" className="text-lg font-extrabold tracking-tight">Entradas e saídas</h2>
          <div className="mt-1 divide-y divide-border">
            <CashFlowLine
              icon={ArrowDownLeft}
              label="Entradas registradas"
              value={budget.realized.inflow}
              pending={budget.pending.inflow}
              iconClassName="bg-paid/12 text-paid"
            />
            <CashFlowLine
              icon={ArrowUpRight}
              label="Saídas registradas"
              value={budget.realized.outflow}
              pending={budget.pending.outflow}
              iconClassName="bg-primary/10 text-primary"
            />
          </div>
        </section>
      </div>

      {budget.resales && (
        <section aria-labelledby="budget-resales-title" className="rounded-2xl border bg-card p-5 sm:px-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="budget-resales-title" className="text-lg font-extrabold tracking-tight">Resultado das revendas</h2>
            <p className="text-sm text-muted-foreground">{budget.resales.count} {budget.resales.count === 1 ? 'venda' : 'vendas'} no período</p>
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
            <div><dt className="text-muted-foreground">Total vendido</dt><dd className="mt-1 break-words font-bold tabular-nums">{formatBudgetMoney(budget.resales.revenue)}</dd></div>
            <div><dt className="text-muted-foreground">Custo das compras</dt><dd className="mt-1 break-words font-bold tabular-nums">{formatBudgetMoney(budget.resales.cost)}</dd></div>
            <div><dt className="text-muted-foreground">{budget.resales.profit.startsWith('-') ? 'Prejuízo' : 'Lucro'}</dt><dd className={cn('mt-1 break-words font-bold tabular-nums', budget.resales.profit.startsWith('-') ? 'text-destructive' : 'text-receivable')}>{formatBudgetMoney(budget.resales.profit)}</dd></div>
          </dl>
        </section>
      )}

      <div className="space-y-8 sm:space-y-7">
        <Composition budget={budget} onRowClick={onRowClick} />
        <Overdue budget={budget} onRowClick={onRowClick} />
      </div>
    </div>
  )
}

export default function BudgetPage() {
  const { period, budgetAllTime: allTime, setBudgetAllTime: setAllTime } = useMonthPeriod()
  const [drilldownBucket, setDrilldownBucket] = useState<BudgetV2DrilldownBucket | null>(null)
  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['budget-v2', allTime ? 'ALL_TIME' : 'MONTH', period.month, period.year],
    queryFn: () => getBudgetV2(allTime
      ? { preset: BudgetV2PeriodPreset.ALL_TIME }
      : { preset: BudgetV2PeriodPreset.MONTH, month: period.month, year: period.year }),
    placeholderData: keepPreviousData,
  })

  if (isLoading && !data) return <LoadingState />
  if (isError && !data) {
    return <QueryError message="Não foi possível carregar o orçamento." isFetching={isFetching} onRetry={() => void refetch()} />
  }
  if (!data) return null

  return (
    <>
      <BudgetContent
        budget={data}
        allTime={allTime}
        onAllTimeChange={() => {
          setDrilldownBucket(null)
          setAllTime((value) => !value)
        }}
        onRowClick={setDrilldownBucket}
      />
      <BudgetDrilldownDrawer
        bucket={drilldownBucket}
        period={period}
        allTime={allTime}
        open={drilldownBucket !== null}
        onClose={() => setDrilldownBucket(null)}
      />
    </>
  )
}
