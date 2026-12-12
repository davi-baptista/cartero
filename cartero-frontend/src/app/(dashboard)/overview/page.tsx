'use client'

import { useState, useEffect, useMemo, memo } from 'react'
import Link from 'next/link'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { useOverviewDetailNavigation, type OverviewDetailParam } from '@/lib/overview-detail-navigation'
import { useQuery } from '@tanstack/react-query'
import type { LucideIcon } from 'lucide-react'
import { ChartNoAxesColumnIncreasing, ShoppingBag, CreditCard, HandCoins, Wallet, User, TriangleAlert, RotateCcw, Loader2, ChevronDown, ChevronUp } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { useMonthPeriod } from '@/components/month-nav'
import { getTransactions } from '@/services/transactions.service'
import { getInvoices } from '@/services/invoices.service'
import { getBanks } from '@/services/banks.service'
import { getDebts } from '@/services/debts.service'
import { getReceivables } from '@/services/receivables.service'
import { formatCurrency, formatMonthYear, formatRelativeDate } from '@/lib/formatters'
import {
  expenseSignedAmount,
  isOwnExpense,
  isRefundTransaction,
} from '@/lib/money-semantics'
import { accountToday, accountTodayDate, formatDateValue } from '@/lib/date'
import { useAuth } from '@/providers/auth-provider'
import { resolveCategoryIcon } from '@/lib/category-icons'
import {
  formatDueTimingFromISO,
  invoiceTimingLabel,
} from '@/lib/invoice-timing'
import { cn } from '@/lib/utils'
import {
  buildCalendarEvents,
  calendarDayState,
  calendarDaySurface,
  eventsForDay,
  CAL_KIND_DOT_CLASS,
  CAL_KIND_LABEL,
  type CalEvent,
} from '@/lib/calendar-events'
import {
  buildAttentionSelection,
} from '@/lib/overview-attention'
import {
  groupAttention,
  groupSelectedDay,
  aggregateOpenTiming,
  limitAgenda,
  type AgendaGroup,
  type AgendaEntry,
} from '@/lib/overview-agenda'
import { resolveAgendaPresentation, type AgendaIconKind } from '@/lib/overview-agenda-presentation'
import { FinancialListRow } from '@/components/ui/financial-list-row'
import { OverviewContextualDetails } from '@/components/overview-contextual-details'
import { Button } from '@/components/ui/button'
import type { Invoice, Debt, Receivable, Bank, Transaction } from '@/types'

// ─── Constants ────────────────────────────────────────────────────────────────

// Rótulo e cor de status vêm de `@/lib/invoice-status` — este mapa era uma
// cópia byte a byte do que existia em `budget` e em `banks/[id]/invoices`.

// ─── Helpers ──────────────────────────────────────────────────────────────────

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function monthRange(year: number, month: number) {
  const start = `${year}-${String(month).padStart(2, '0')}-01`
  const end = formatDateValue(new Date(year, month, 0))
  return { startDate: start, endDate: end }
}

/** Dívidas e recebíveis guardam a data como string ISO. */
function formatDueDate(dateString: string, today: Date): string {
  return formatDueTimingFromISO(dateString, today)
}

/**
 * Erro de carregamento de um widget.
 *
 * Existe porque os widgets da Visão Geral têm queries INDEPENDENTES: se as
 * categorias falham e o painel de atenção carrega, o certo é errar só ali. A
 * alternativa — um estado de erro global — apagaria informação que chegou bem.
 *
 * Sem isso, uma falha de API renderizava "Sem gastos no período": o app
 * afirmando que o usuário não gastou nada quando apenas não conseguiu saber.
 */
function WidgetError({
  message,
  isFetching,
  onRetry,
}: {
  message: string
  isFetching: boolean
  onRetry: () => void
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center py-12 text-center"
    >
      <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-destructive/10">
        <TriangleAlert className="size-5 text-destructive/70" aria-hidden />
      </div>
      <p className="text-sm font-medium">{message}</p>
      <p className="mt-1 max-w-[26ch] text-xs text-muted-foreground">
        Verifique sua conexão e tente novamente.
      </p>
      <Button
        variant="outline"
        size="sm"
        className="mt-4 gap-1.5"
        disabled={isFetching}
        onClick={onRetry}
      >
        {isFetching ? (
          <Loader2 className="size-3.5 animate-spin" aria-hidden />
        ) : (
          <RotateCcw className="size-3.5" aria-hidden />
        )}
        {isFetching ? 'Carregando…' : 'Tentar novamente'}
      </Button>
    </div>
  )
}

// ─── Category breakdown ───────────────────────────────────────────────────────

interface CategoryRowData {
  categoryId: string
  name: string
  color?: string
  icon?: string
  amount: number
  pct: number
}

const CategoryBar = memo(function CategoryBar({
  name,
  color,
  icon,
  amount,
  pct,
  href,
}: CategoryRowData & { href: string }) {
  const { Icon } = resolveCategoryIcon(icon)
  const barColor = color ?? 'var(--primary)'

  /*
    Categoria líquida negativa: os estornos do período passaram do gasto.

    A barra fica vazia (`pct` já vem 0) e o valor usa o token de recebido —
    voltou dinheiro. Sem isso a linha exibiria "-R$ 50" com a cor de despesa,
    lendo como um gasto negativo.
  */
  const isNetRefund = amount < 0

  return (
    <Link
      href={href}
      className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-2.5 gap-y-1.5 rounded-lg px-1 py-3 transition-colors hover:bg-muted/45 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:gap-x-3 sm:px-2"
    >
      <div
        className="row-span-2 flex size-9 items-center justify-center rounded-lg"
        style={{ backgroundColor: `color-mix(in oklch, ${barColor} 15%, transparent)` }}
      >
        <Icon
          aria-hidden="true"
          className="size-3.5"
          style={{ color: `color-mix(in oklch, ${barColor} 45%, var(--foreground))` }}
        />
      </div>

      <span className="min-w-0 wrap-anywhere text-sm font-bold">{name}</span>

      <div aria-hidden="true" className="col-span-3 col-start-2 row-start-2 h-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: barColor }} />
      </div>

      <span
        className={cn(
          'col-start-3 row-start-1 text-right text-sm font-bold tabular-nums',
          isNetRefund && 'text-receivable',
        )}
      >
        {formatCurrency(amount)}
      </span>

      <span className="col-start-4 row-start-1 min-w-8 text-right text-xs tabular-nums text-muted-foreground">
        {isNetRefund ? '—' : `${pct.toFixed(0)}%`}
      </span>

    </Link>
  )
})

function AnimatedSpendingAmount({ amount }: { amount: number }) {
  const reducedMotion = useReducedMotion()
  const displayedAmount = useMotionValue(amount)
  const formattedAmount = useTransform(displayedAmount, formatCurrency)

  useEffect(() => {
    if (reducedMotion) {
      displayedAmount.jump(amount)
      return
    }
    if (displayedAmount.get() === amount) return

    const animation = animate(displayedAmount, amount, { duration: 0.52, ease: [0.18, 0.76, 0.25, 1] })
    return () => animation.stop()
  }, [amount, displayedAmount, reducedMotion])

  return (
    <p className="wrap-anywhere text-[2.25rem] leading-none font-extrabold tracking-[-0.04em] tabular-nums sm:text-5xl">
      <span className="sr-only">{formatCurrency(amount)}</span>
      <motion.span aria-hidden="true">{formattedAmount}</motion.span>
    </p>
  )
}

function SpendingMetric({
  rows,
  total,
  isLoading,
  isError,
  isFetching,
  onRetry,
}: {
  rows: CategoryRowData[]
  /** Soma das linhas — por construção igual ao gasto próprio do período. */
  total: number
  isLoading: boolean
  isError: boolean
  isFetching: boolean
  onRetry: () => void
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const spending = rows.filter((row) => row.amount > 0)
  const chartRows = spending.slice(0, 5)
  const selected = chartRows.find((row) => row.categoryId === selectedId)
  const peak = chartRows[0]?.amount ?? 1

  return (
    <section aria-labelledby="spending-title" className="metric-surface min-w-0 rounded-2xl p-5 sm:p-7 lg:col-start-1 lg:row-start-1 lg:self-stretch">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 id="spending-title" className="text-base font-bold sm:text-lg">Seus gastos no mês</h2>
        <ChartNoAxesColumnIncreasing className="size-9 shrink-0 rounded-lg bg-white/10 p-2 text-[var(--chart-1)]" aria-hidden="true" />
      </div>

      {isLoading ? (
        <div className="space-y-5" role="status" aria-label="Carregando seus gastos">
          <Skeleton className="h-11 w-48 bg-white/10" />
          <Skeleton className="h-28 w-full bg-white/10" />
        </div>
      ) : isError ? (
        <div className="rounded-xl bg-card text-foreground">
          <WidgetError message="Não foi possível carregar seus gastos" isFetching={isFetching} onRetry={onRetry} />
        </div>
      ) : (
        <>
          <div aria-live="polite" aria-atomic="true">
            <AnimatedSpendingAmount amount={selected?.amount ?? total} />
            <p className="mt-2 line-clamp-2 h-10 text-sm leading-5 text-[var(--metric-muted)]">
              {selected ? `${selected.name} · ${selected.pct.toFixed(0)}% dos gastos por categoria` : 'Sua parte nas faturas e nos demais gastos.'}
            </p>
          </div>

          {chartRows.length > 0 ? (
            <div className="mt-2">
              <p id="spending-chart-instructions" className="sr-only">Ative uma barra para ver os gastos da categoria. Ative a mesma barra novamente para voltar ao total.</p>
              <div role="group" aria-label="Gastos por categoria no gráfico" aria-describedby="spending-chart-instructions" className="grid auto-cols-fr grid-flow-col gap-1.5 sm:gap-3">
                {chartRows.map((row, index) => {
                  const isSelected = selected?.categoryId === row.categoryId
                  const color = row.color
                    ? `color-mix(in oklch, ${row.color} 57%, var(--metric-foreground))`
                    : `var(--chart-${index + 1})`

                  return (
                    <button
                      key={row.categoryId}
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`${row.name}, ${formatCurrency(row.amount)}, ${row.pct.toFixed(0)}%`}
                      onClick={() => setSelectedId((current) => current === row.categoryId ? null : row.categoryId)}
                      className="group min-w-0 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                    >
                      <span aria-hidden="true" className="flex h-24 items-end justify-center border-b border-white/15 px-1.5 pt-2 sm:h-28 sm:px-4">
                        <span
                          className="min-h-0.5 w-full max-w-20 rounded-t-lg transition-[background-color,filter] duration-500 ease-out group-hover:brightness-110 group-aria-pressed:saturate-150"
                          style={{
                            backgroundColor: selected && !isSelected ? 'var(--metric-bar-muted)' : color,
                            height: `${(row.amount / peak) * 100}%`,
                          }}
                        />
                      </span>
                      <span aria-hidden="true" className="block h-9 overflow-hidden px-0.5 pt-1.5 text-[11px] leading-3.5 font-semibold text-[var(--metric-muted)] group-aria-pressed:text-white sm:truncate sm:px-1 sm:pt-2 sm:text-xs">{row.name}</span>
                    </button>
                  )
                })}
              </div>
              {spending.length > chartRows.length && <p className="mt-2 text-xs text-[var(--metric-muted)]">As cinco categorias com maior gasto</p>}
            </div>
          ) : rows.length === 0 ? (
            <div className="mt-6 flex items-center gap-3 border-t border-white/15 pt-4 text-sm text-[var(--metric-muted)]">
              <ShoppingBag className="size-5 shrink-0" aria-hidden="true" />
              <p>Nenhum gasto registrado neste mês.</p>
            </div>
          ) : null}
        </>
      )}
    </section>
  )
}

function CategoryBreakdown({ rows }: { rows: CategoryRowData[] }) {
  return (
    <section aria-labelledby="category-spending-title" className="min-w-0 rounded-2xl border bg-card px-4 pt-5 pb-2 sm:px-6 lg:col-start-1 lg:row-start-2">
      <h2 id="category-spending-title" className="mb-2 text-lg font-extrabold tracking-tight">Por categoria</h2>
      <div className="divide-y divide-border/70">
        {rows.map((row) => (
          <CategoryBar key={row.categoryId} {...row} href={`/movements/statement?categoryId=${row.categoryId}`} />
        ))}
      </div>
    </section>
  )
}

// ─── Attention panel ──────────────────────────────────────────────────────────

/** Ícone neutro compartilhado das rows deste painel; o status carrega a semântica. */
function AttentionRowIcon({
  icon: Icon,
  containerClass,
  iconClass,
}: {
  icon: LucideIcon
  containerClass: string
  iconClass: string
}) {
  return (
    <div className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg', containerClass)}>
      <Icon className={cn('size-4', iconClass)} aria-hidden="true" />
    </div>
  )
}

function agendaKindLabel(kind: AgendaEntry['kind'], count: number): string {
  const labels = {
    debt: count === 1 ? 'Dívida' : 'Dívidas',
    receivable: count === 1 ? 'valor a receber' : 'valores a receber',
    'invoice-due': 'fatura',
  }
  return labels[kind]
}

function AgendaMeta({
  description,
  status,
  statusClass,
}: {
  description: string
  status: string
  statusClass: string
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-1 gap-y-0.5 text-xs">
      <span className="min-w-0 wrap-anywhere text-muted-foreground">{description}</span>
      <span className="inline-flex min-w-0 items-baseline gap-1 text-muted-foreground">
        <span aria-hidden="true">·</span>
        <span className={statusClass}>{status}</span>
      </span>
    </div>
  )
}

function AgendaSummaryRow({
  group,
  today,
  onOpenDetail,
}: {
  group: AgendaGroup
  today: Date
  onOpenDetail: (param: OverviewDetailParam, id: string) => void
}) {
  const entry = group.entries[0]
  const count = group.entries.length
  const total = group.entries.reduce((sum, item) => sum + item.amount, 0)
  const isSettled = group.entries.every((item) => item.settled)
  const isInvoice = entry.kind === 'invoice-due'
  const invoice = entry.invoice
  // Preserve the shared non-invoice contract: `const dueText = entry.dueDate ? formatDueDate(entry.dueDate, today).toLowerCase() : undefined`
  const dueText = isInvoice && invoice
    ? invoiceTimingLabel(invoice, today).toLowerCase()
    : entry.dueDate ? formatDueDate(entry.dueDate, today).toLowerCase() : undefined
  const aggregateTiming = count > 1 ? aggregateOpenTiming(group.entries, today) : null
  const timingText = aggregateTiming?.text ?? dueText
  const title = group.personName ?? entry.title
  const description =
    count > 1
      ? `${count} ${agendaKindLabel(group.kind, count)}`
      : group.personName && !isInvoice
        ? entry.title
        : isInvoice && invoice
          ? `Fatura de ${capitalize(formatMonthYear(invoice.month, invoice.year))}`
          : agendaKindLabel(group.kind, count)
  const status =
    count > 1
      ? isSettled
        ? group.kind === 'receivable' ? 'recebidos' : 'pagos'
        : aggregateTiming?.text ?? 'pendentes'
      : isSettled
        ? entry.status
        : timingText ?? entry.status
  const presentation = resolveAgendaPresentation({
    kind: group.kind,
    hasPerson: Boolean(group.personId),
    statusText: status,
    isSettled,
  })
  const Icon = ({
    invoice: CreditCard,
    debt: HandCoins,
    receivable: Wallet,
    person: User,
  } satisfies Record<AgendaIconKind, LucideIcon>)[presentation.iconKind]
  const accessible = `${title}, ${description}, ${presentation.statusText}, ${formatCurrency(total)}`
  const detailParam: OverviewDetailParam =
    count > 1 && group.personId
      ? 'personId'
      : group.kind === 'invoice-due'
        ? 'invoiceId'
        : group.kind === 'debt'
          ? 'debtId'
          : 'receivableId'
  const detailId = count > 1 && group.personId ? group.personId : entry.entityId

  return (
    <FinancialListRow
      onView={detailId ? () => onOpenDetail(detailParam, detailId) : undefined}
      href={undefined}
      ariaLabel={accessible}
      leading={
        <AttentionRowIcon
          icon={Icon}
          containerClass={presentation.iconContainerClass}
          iconClass={presentation.iconClass}
        />
      }
      title={title}
      meta={
        <AgendaMeta
          description={description}
          status={presentation.statusText}
          statusClass={presentation.statusClass}
        />
      }
      trailing={
        <span className="text-sm font-semibold tabular-nums tracking-[-0.02em] text-foreground">
          {formatCurrency(total)}
        </span>
      }
      className="gap-2.5 py-2.5 sm:gap-3 sm:py-3"
    />
  )
}

function AgendaSection({
  title,
  groups,
  today,
  overflowLabel,
  overflowCount,
  expanded,
  onToggleExpanded,
  onOpenDetail,
}: {
  title: string
  groups: AgendaGroup[]
  today: Date
  overflowLabel: { singular: string; plural: string }
  overflowCount: number
  expanded: boolean
  onToggleExpanded: () => void
  onOpenDetail: (param: OverviewDetailParam, id: string) => void
}) {
  return (
    <section aria-label={title}>
      <h3 className="mb-1.5 text-sm font-semibold tracking-tight">{title}</h3>
      {groups.length > 0 && (
        <div className="divide-y divide-border/50">
          {groups.map((group) => (
            <AgendaSummaryRow key={group.key} group={group} today={today} onOpenDetail={onOpenDetail} />
          ))}
        </div>
      )}
      {overflowCount > 0 && (
        <button
          type="button"
          onClick={onToggleExpanded}
          className="mt-1.5 inline-flex min-h-8 items-center gap-1 rounded-md px-1 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-expanded={expanded}
        >
          {expanded
            ? 'Mostrar menos'
            : `Ver mais ${overflowCount} ${overflowCount === 1 ? overflowLabel.singular : overflowLabel.plural}`}
          {expanded ? <ChevronUp className="size-3.5" aria-hidden /> : <ChevronDown className="size-3.5" aria-hidden />}
        </button>
      )}
    </section>
  )
}


// ─── Calendar section ────────────────────────────────────────────────────────

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

/**
 * Agenda contextual: dia selecionado e pendências, sempre visíveis.
 *
 * O calendário responde "o que acontece NESTE DIA?" e pendências respondem
 * "o que ainda exige minha atenção AGORA?". As duas respostas vivem no mesmo
 * painel, sem uma escolha intermediária.
 */
function CalendarSection({
  year,
  month,
  debts,
  receivables,
  invoices,
  transactions,
  banks,
  isLoading,
  isError,
  isFetching,
  onRetry,
  attentionInvoices,
  attentionDebts,
  attentionReceivables,
  attentionLoading,
  attentionError,
  attentionFetching,
  onRetryAttention,
  onOpenDetail,
}: {
  year: number
  month: number
  debts: Debt[]
  receivables: Receivable[]
  invoices: Invoice[]
  /** Movimentações diretas do mês — o calendário antes ignorava todas. */
  transactions: Transaction[]
  banks: Bank[]
  isLoading: boolean
  /** Alguma fonte falhou: o mês está incompleto. */
  isError: boolean
  isFetching: boolean
  onRetry: () => void
  attentionInvoices: Invoice[]
  attentionDebts: Debt[]
  attentionReceivables: Receivable[]
  attentionLoading: boolean
  attentionError: boolean
  attentionFetching: boolean
  onRetryAttention: () => void
  onOpenDetail: (param: OverviewDetailParam, id: string) => void
}) {
  /*
    "Hoje" (TZ3): conta com `User.timeZone` configurado usa a timezone
    financeira da conta; conta legada (`timeZone === null`) preserva EXATO
    o fuso local do navegador, como sempre foi.
  */
  const { user } = useAuth()
  const today = useMemo(() => accountTodayDate(user?.timeZone ?? null), [user?.timeZone])
  const todayStr = useMemo(() => accountToday(user?.timeZone ?? null), [user?.timeZone])
  const [todayYear, todayMonth, todayDate] = todayStr.split('-').map(Number)
  const isCurrentMonth = todayYear === year && todayMonth === month
  const todayDay = isCurrentMonth ? todayDate : -1

  /*
    §3/§5: mês atual inicia com hoje selecionado; outro mês inicia neutro
    (null — nenhum "hoje" artificial). `key={year-month}` no ponto de uso
    remonta este componente a cada troca de mês, então este useState só
    precisa resolver o valor inicial corretamente uma vez por montagem.
  */
  const [selectedDay, setSelectedDay] = useState<number | null>(
    isCurrentMonth ? todayDate : null,
  )
  /** Nome por id: evita `banks.find()` dentro do laço de faturas. */
  const bankNames = useMemo(
    () => new Map(banks.map((bank) => [bank.id, bank.name])),
    [banks],
  )

  const eventsByDay = useMemo(
    () =>
      buildCalendarEvents({
        year,
        month,
        debts,
        receivables,
        invoices,
        transactions,
        bankNames,
        today: todayStr,
      }),
    [year, month, debts, receivables, invoices, transactions, bankNames, todayStr],
  )

  const firstDOW = new Date(year, month - 1, 1).getDay()
  const daysInMonth = new Date(year, month, 0).getDate()
  const cells: Array<number | null> = [
    ...Array(firstDOW).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]
  while (cells.length % 7 !== 0) cells.push(null)

  const selectedEvents = eventsForDay(eventsByDay, selectedDay)
  const isTodaySelected = selectedDay !== null && selectedDay === todayDay
  const dayLabel = selectedDay === null
    ? 'Selecione um dia'
    : isTodaySelected
      ? 'Hoje'
      : formatRelativeDate(`${year}-${String(month).padStart(2, '0')}-${String(selectedDay).padStart(2, '0')}`)

  const [selectedDayExpanded, setSelectedDayExpanded] = useState(false)
  const [attentionExpanded, setAttentionExpanded] = useState(false)
  const selectedGroupsAll = groupSelectedDay(selectedEvents)
  const selectedGroupsLimited = limitAgenda(selectedGroupsAll, 4)
  const selectedGroups = selectedDayExpanded
    ? { visible: selectedGroupsAll, hiddenItems: selectedGroupsLimited.hiddenItems }
    : selectedGroupsLimited
  const selectedIds = new Set(selectedEvents.map((event) => event.id))
  const attentionGroupsAll = groupAttention({
      invoices: attentionInvoices,
      banks,
      debts: attentionDebts,
      receivables: attentionReceivables,
      hiddenIds: selectedIds,
      today,
    })
  const attentionGroupsLimited = limitAgenda(
    attentionGroupsAll,
    4,
  )
  const attentionGroups = attentionExpanded
    ? { visible: attentionGroupsAll, hiddenItems: attentionGroupsLimited.hiddenItems }
    : attentionGroupsLimited
  const attentionAllEmpty = attentionGroups.visible.length === 0

  return (
    <section aria-label="Calendário e itens que requerem atenção" className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
      <div className="grid w-full min-w-0 gap-4">
      <div className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5">
      <h2 className="mb-3 text-lg font-extrabold tracking-tight">Calendário</h2>
      {/*
        Enquanto qualquer fonte carrega, o grid fica em skeleton.

        Renderizar o calendário parcial faria "nenhum evento" piscar em dias
        que na verdade têm eventos ainda em trânsito.
      */}
      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-6 w-full rounded-lg" />
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-lg" />
          ))}
        </div>
      ) : (
        <>
          {/*
            Erro parcial: o que carregou continua visível, com aviso de que
            falta coisa. Esconder tudo perderia informação boa; não avisar
            afirmaria que os eventos ausentes não existem.
          */}
          {isError && (
            <div
              role="alert"
              className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-pending/25 bg-pending/5 px-3 py-2"
            >
              <TriangleAlert className="size-3.5 shrink-0 text-pending" aria-hidden />
              <p className="flex-1 text-xs text-muted-foreground">
                Alguns eventos não puderam ser carregados.
              </p>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 gap-1.5 text-xs"
                disabled={isFetching}
                onClick={onRetry}
              >
                {isFetching ? (
                  <Loader2 className="size-3 animate-spin" aria-hidden />
                ) : (
                  <RotateCcw className="size-3" aria-hidden />
                )}
                Tentar novamente
              </Button>
            </div>
          )}

          {/* Weekday headers */}
          <div className="mb-1 grid grid-cols-7 gap-1 border-b border-border/70 pb-2">
            {WEEKDAYS.map((d) => (
              <div key={d} className="text-center text-xs font-medium text-muted-foreground">
                {d}
              </div>
            ))}
          </div>

          {/* Day grid */}
          <div className="grid grid-cols-7 gap-1">
            {cells.map((day, idx) => {
              if (day === null) return <div key={`e-${idx}`} />

              const events = eventsForDay(eventsByDay, day)
              const dayIso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
              const isToday = dayIso === todayStr
              const isSelected = day === selectedDay
              const isPast = dayIso < todayStr
              const dayState = calendarDayState(events)
              const isHistoricalResolved = isPast && !dayState.hasUnresolvedOverdue
              const hasEvents = events.length > 0

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    setSelectedDay(isSelected ? null : day)
                    setSelectedDayExpanded(false)
                  }}
                  aria-pressed={isSelected || undefined}
                  aria-current={isToday ? 'date' : undefined}
                  aria-label={`Dia ${day}${hasEvents ? `, ${events.length} item${events.length > 1 ? 's' : ''}: ${dayState.allKinds.map((kind) => CAL_KIND_LABEL[kind]).join(', ')}` : ''}${isSelected ? ', selecionado' : ''}${dayState.hasUnresolvedOverdue ? ', possui item vencido' : ''}`}
                  className={cn(
                    'flex min-h-11 min-w-0 cursor-pointer flex-col items-center gap-0.5 rounded-lg py-1 transition-colors focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring',
                    calendarDaySurface({
                      hasUnresolvedOverdue: dayState.hasUnresolvedOverdue,
                      isSelected,
                      isPast,
                      hasEvents,
                    }),
                    isSelected && 'ring-1 ring-inset ring-primary/60',
                  )}
                >
                  <span
                    className={cn(
                      'flex size-7 items-center justify-center rounded-full text-sm font-medium leading-none tabular-nums',
                      isToday
                        ? 'bg-brand-primary text-primary-foreground'
                        : isSelected
                          ? 'text-primary'
                          : isHistoricalResolved
                            ? 'text-muted-foreground'
                            : 'text-foreground',
                    )}
                  >
                    {day}
                  </span>
                  <div className="flex min-h-[6px] items-center gap-0.5">
                    {dayState.visibleKinds.slice(0, 3).map((kind) => (
                      <span
                        key={kind}
                        className={cn('size-1.5 rounded-full', CAL_KIND_DOT_CLASS[kind])}
                        aria-hidden
                      />
                    ))}
                  </div>
                </button>
              )
            })}
          </div>

          {/* Legenda: tipo de entidade; status continua semântico na agenda. */}
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-border/70 pt-3">
            {(
              [
                ['invoice-due', 'Fatura'],
                ['debt', 'Dívida'],
                ['receivable', 'A Receber'],
              ] as [CalEvent['kind'], string][]
            ).map(([kind, label]) => (
              <div key={kind} className="flex items-center gap-1.5">
                <span className={cn('size-2 shrink-0 rounded-full', CAL_KIND_DOT_CLASS[kind])} aria-hidden />
                <span className="text-xs text-muted-foreground">{label}</span>
              </div>
            ))}
          </div>

          {/* ─── Painel contextual: Hoje/dia selecionado × Pendências ─── */}
          </>
        )}
        </div>
        <div className="w-full min-w-0 rounded-2xl border bg-card p-4 sm:p-5">
          <div className="space-y-5">
            <section aria-label={dayLabel}>
              <h3 className="mb-1.5 text-base font-extrabold tracking-tight">{dayLabel}</h3>
              {selectedDay === null ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  Selecione um dia no calendário.
                </p>
              ) : selectedEvents.length === 0 ? (
                <p className="py-1 text-xs text-muted-foreground">
                  {isTodaySelected ? 'Nenhum evento para hoje.' : 'Nenhum evento neste dia.'}
                </p>
              ) : (
                <div className="divide-y divide-border/50">
                  {selectedGroups.visible.map((group) => (
                    <AgendaSummaryRow key={group.key} group={group} today={today} onOpenDetail={onOpenDetail} />
                  ))}
                </div>
              )}
              {selectedGroupsLimited.hiddenItems > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedDayExpanded((value) => !value)}
                  className="mt-2 inline-flex min-h-8 items-center gap-1 rounded-md px-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-expanded={selectedDayExpanded}
                >
                  {selectedDayExpanded
                    ? 'Mostrar menos'
                    : `Ver mais ${selectedGroupsLimited.hiddenItems} ${selectedGroupsLimited.hiddenItems === 1 ? 'item' : 'itens'}`}
                  {selectedDayExpanded ? <ChevronUp className="size-3.5" aria-hidden /> : <ChevronDown className="size-3.5" aria-hidden />}
                </button>
              )}
            </section>

            <div className="border-t border-border/60 pt-4">
              {attentionLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-3 w-24" />
                  {Array.from({ length: 3 }).map((_, index) => (
                    <div key={index} className="flex items-center gap-3 py-2">
                      <Skeleton className="size-7 shrink-0 rounded-lg" />
                      <div className="flex flex-1 flex-col gap-1.5">
                        <Skeleton className="h-3.5 w-32" />
                        <Skeleton className="h-3 w-24" />
                      </div>
                      <Skeleton className="h-4 w-20" />
                    </div>
                  ))}
                </div>
              ) : attentionError ? (
                <WidgetError
                  message="Não foi possível carregar as pendências"
                  isFetching={attentionFetching}
                  onRetry={onRetryAttention}
                />
              ) : attentionAllEmpty ? (
                <section aria-label="Pendências">
                  <h3 className="mb-1.5 text-sm font-semibold tracking-tight">Pendências</h3>
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    Nenhuma pendência agora.
                  </p>
                </section>
              ) : (
                <AgendaSection
                  title="Pendências"
                  groups={attentionGroups.visible}
                   today={today}
                   overflowLabel={{ singular: 'pendência', plural: 'pendências' }}
                   overflowCount={attentionGroups.hiddenItems}
                   expanded={attentionExpanded}
                   onToggleExpanded={() => setAttentionExpanded((value) => !value)}
                   onOpenDetail={onOpenDetail}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function OverviewPage() {
  // O mês é contexto do app, controlado pela barra superior.
  const { period } = useMonthPeriod()
  const { month, year } = period
  const { user } = useAuth()
  const attentionToday = useMemo(
    () => accountTodayDate(user?.timeZone ?? null),
    [user?.timeZone],
  )

  const { startDate, endDate } = useMemo(() => monthRange(year, month), [year, month])

  // ── Queries ──
  const {
    data: transactions,
    isLoading: txLoading,
    isError: txError,
    isFetching: txFetching,
    refetch: refetchTx,
  } = useQuery({
    queryKey: ['transactions', { startDate, endDate, invoicePeriod: true }],
    queryFn: () => getTransactions({ startDate, endDate, invoicePeriod: true }),
  })

  const {
    data: invoices = [],
    isLoading: invLoading,
    isError: invError,
    isFetching: invFetching,
    refetch: refetchInvoices,
  } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => getInvoices(),
  })

  const { data: banks = [] } = useQuery({
    queryKey: ['banks'],
    queryFn: () => getBanks(),
  })

  const {
    data: debts = [],
    isLoading: debtLoading,
    isError: debtError,
    isFetching: debtFetching,
    refetch: refetchDebts,
  } = useQuery({
    queryKey: ['debts'],
    queryFn: () => getDebts(),
  })

  const {
    data: receivables = [],
    isLoading: recLoading,
    isError: recError,
    isFetching: recFetching,
    refetch: refetchReceivables,
  } = useQuery({
    queryKey: ['receivables'],
    queryFn: () => getReceivables(),
  })

  const attentionLoading = invLoading || debtLoading || recLoading
  /*
    O painel junta três fontes: se qualquer uma falhar, o conjunto está
    incompleto e mostrar o resto como se fosse tudo seria enganoso.
  */
  const attentionError = invError || debtError || recError
  const attentionFetching = invFetching || debtFetching || recFetching

  /*
    O calendário depende de quatro fontes. Se qualquer uma falhar, o mês está
    INCOMPLETO — e mostrar o resto sem avisar afirmaria que não há eventos
    daquele tipo.
  */
  const calendarLoading = txLoading || invLoading || debtLoading || recLoading
  const calendarError = txError || invError || debtError || recError
  const calendarFetching =
    txFetching || invFetching || debtFetching || recFetching

  function retryCalendar() {
    void refetchTx()
    void refetchInvoices()
    void refetchDebts()
    void refetchReceivables()
  }

  function retryAttention() {
    void refetchInvoices()
    void refetchDebts()
    void refetchReceivables()
  }

  // ── Derived data ──
  // Aqui a pergunta é "quanto EU gastei", não "o que passou pelo cartão":
  // compras feitas para outra pessoa voltam como A Receber e não são custo do
  // usuário. Estornos abatem a própria categoria, em vez de sumir do total —
  // mesma regra já usada no detalhe da fatura.
  const categoryRows = useMemo((): CategoryRowData[] => {
    if (!transactions) return []
    // Saídas próprias mais os estornos próprios: o estorno precisa entrar para
    // poder abater a categoria (o filtro de saída sozinho o excluiria).
    const ownExpenses = transactions.filter(
      (t) => !t.personId && (isOwnExpense(t) || isRefundTransaction(t)),
    )
    const grouped = new Map<string, { amount: number; name: string; color?: string; icon?: string }>()

    for (const tx of ownExpenses) {
      const signed = expenseSignedAmount(tx)
      const existing = grouped.get(tx.categoryId)
      if (existing) {
        existing.amount += signed
      } else {
        grouped.set(tx.categoryId, {
          amount: signed,
          name: tx.category?.name ?? 'Sem categoria',
          color: tx.category?.color,
          icon: tx.category?.icon,
        })
      }
    }

    /*
      Categoria com estorno maior que o gasto CONTINUA na lista.

      Antes ela era descartada por `amount > 0`, e a soma das linhas exibidas
      deixava de fechar com o total de gastos próprios: com R$ 300 em
      Restaurantes, R$ 350 de estorno e R$ 200 em Mercado, a tela mostrava
      R$ 200 enquanto o gasto real do mês era R$ 150. Sumir com a linha
      esconde justamente o fato interessante — o estorno que passou do gasto.

      O que precisa ser tratado é a BARRA, que não aceita largura negativa.
    */
    const entries = Array.from(grouped.entries()).filter(
      ([, value]) => value.amount !== 0,
    )

    /*
      Denominador do percentual: só as categorias positivas.

      Usar a soma líquida (que pode ser zero ou negativa) produziria
      Infinity/NaN e barras absurdas. Uma categoria negativa não tem
      "percentual do gasto" — ela devolveu dinheiro.
    */
    const positiveTotal = entries.reduce(
      (sum, [, value]) => (value.amount > 0 ? sum + value.amount : sum),
      0,
    )

    return entries
      .map(([categoryId, { amount, name, color, icon }]) => ({
        categoryId,
        name,
        color,
        icon,
        amount,
        pct:
          amount > 0 && positiveTotal > 0 ? (amount / positiveTotal) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
  }, [transactions])

  /**
   * Total de gastos próprios do período — a mesma base das categorias.
   *
   * Existe para a tela poder AFIRMAR a reconciliação em vez de deixar o
   * usuário somar linhas: por construção,
   * `sum(categoryRows.amount) === ownExpenseTotal`.
   */
  const ownExpenseTotal = useMemo(
    () => categoryRows.reduce((sum, row) => sum + row.amount, 0),
    [categoryRows],
  )

  /*
    Seleção de pendências — extraída para `overview-attention.ts`
    (Overview Agenda V1). Mesmas regras de antes: current-state, sempre
    relativo a hoje, nunca ao mês navegado no calendário abaixo.
  */
  const attention = useMemo(
    () => buildAttentionSelection({ invoices, banks, debts, receivables }, attentionToday),
    [invoices, banks, debts, receivables, attentionToday],
  )
  const detail = useOverviewDetailNavigation()

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6 sm:space-y-8">
      <header>
        <h1 className="text-4xl leading-tight font-extrabold tracking-[-0.04em] text-primary sm:text-5xl">Início</h1>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">Acompanhe seus gastos, vencimentos e valores a receber.</p>
      </header>

      <div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(19rem,1fr)]">
        <SpendingMetric
          key={`spending-${year}-${month}`}
          rows={categoryRows}
          total={ownExpenseTotal}
          isLoading={txLoading}
          isError={txError}
          isFetching={txFetching}
          onRetry={() => void refetchTx()}
        />

        <CalendarSection
          key={`${year}-${month}`}
          year={year}
          month={month}
          debts={debts}
          receivables={receivables}
          invoices={invoices}
          transactions={transactions ?? []}
          banks={banks}
          isLoading={calendarLoading}
          isError={calendarError}
          isFetching={calendarFetching}
          onRetry={retryCalendar}
          attentionInvoices={attention.invoices}
          attentionDebts={attention.debtsAll}
          attentionReceivables={attention.receivablesAll}
          attentionLoading={attentionLoading}
          attentionError={attentionError}
          attentionFetching={attentionFetching}
          onRetryAttention={retryAttention}
          onOpenDetail={detail.open}
        />

        {!txLoading && !txError && categoryRows.length > 0 && <CategoryBreakdown rows={categoryRows} />}
      </div>

      <OverviewContextualDetails
        activeParam={detail.activeParam}
        activeId={detail.activeId}
        invoices={invoices}
        debts={debts}
        receivables={receivables}
        onClose={detail.close}
        period={{ month, year }}
      />
    </div>
  )
}
