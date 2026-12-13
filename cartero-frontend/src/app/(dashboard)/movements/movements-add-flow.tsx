'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, ChevronDown, ChevronRight, HandCoins, Plus, Receipt } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { DRAWER_SCROLL_REGION_CLASS } from '@/components/ui/drawer-layout'
import { PROGRESSIVE_REVEAL_CLASS } from '@/components/ui/progressive-reveal'
import { TransactionSheet } from '@/app/(dashboard)/transactions/transaction-sheet'
import { DebtSheet } from '@/app/(dashboard)/debts/debt-sheet'
import { ReceivableSheet } from '@/app/(dashboard)/receivables/receivable-sheet'
import { useAuth } from '@/providers/auth-provider'
import { useCreateDebtMutation, useCreateReceivableMutation } from '@/lib/use-create-obligations'
import { useCreateTransactionMutation } from '@/lib/use-create-transaction'
import {
  parseMovementAddTarget,
  movementPostCreateDestination,
  type MovementAddTarget,
} from '@/lib/movements-add-flow'
import type { TransactionKind } from '@/lib/transaction-kind'
import { cn } from '@/lib/utils'

type AddIntent = 'happened' | 'upcoming'

const INTENT_OPTIONS: Array<{ value: AddIntent; label: string }> = [
  { value: 'happened', label: 'Já aconteceu' },
  { value: 'upcoming', label: 'Vai acontecer' },
]

const INTENT_DESCRIPTIONS: Record<AddIntent, string> = {
  happened: 'Registre algo que já entrou ou saiu.',
  upcoming: 'Deixe salvo o que ainda precisa ser pago ou recebido.',
}

const TARGET_DESCRIPTIONS: Record<MovementAddTarget, string> = {
  expense: 'Registre uma saída que já aconteceu.',
  income: 'Registre uma entrada que já aconteceu.',
  receivable: 'Registre um valor que você ainda vai receber.',
  debt: 'Registre uma conta que você ainda precisa pagar.',
}

const TARGETS: Record<AddIntent, Array<{ target: MovementAddTarget; title: string }>> = {
  happened: [
    { target: 'expense', title: 'Gastei' },
    { target: 'income', title: 'Recebi' },
  ],
  upcoming: [
    { target: 'receivable', title: 'Vou receber' },
    { target: 'debt', title: 'Vou pagar' },
  ],
}

const QUICK_TARGETS = [
  { target: 'expense', label: 'Despesa', icon: ArrowUpRight, tone: 'bg-accent text-accent-foreground' },
  { target: 'income', label: 'Receita', icon: ArrowDownLeft, tone: 'bg-receivable/10 text-receivable' },
  { target: 'debt', label: 'Conta a pagar', icon: Receipt, tone: 'bg-pending/10 text-pending' },
  { target: 'receivable', label: 'Valor a receber', icon: HandCoins, tone: 'bg-receivable/10 text-receivable' },
] as const

const OTHER_CREATIONS = [
  { href: '/recurring', label: 'Recorrência' },
  { href: '/banks', label: 'Banco' },
  { href: '/persons', label: 'Pessoa' },
  { href: '/categories', label: 'Categoria' },
] as const

function QuickCreateChoices({ onSelect, onOpenRegistration }: {
  onSelect: (target: MovementAddTarget) => void
  onOpenRegistration: (href: string) => void
}) {
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        {QUICK_TARGETS.map(({ target, label, icon: Icon, tone }) => (
          <button key={target} type="button" onClick={() => onSelect(target)} className="flex min-h-16 items-center gap-2.5 rounded-xl border bg-card px-2.5 py-2 text-left text-sm leading-tight font-bold transition-colors hover:border-primary/40 hover:bg-accent/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            <Icon className={cn('size-8 shrink-0 rounded-lg p-1.5', tone)} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      <details className="group rounded-xl border px-3">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-lg text-sm font-bold focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
          Outros cadastros
          <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="divide-y divide-border border-t pb-1">
          {OTHER_CREATIONS.map(({ href, label }) => (
            <button key={href} type="button" onClick={() => onOpenRegistration(href)} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-1 text-left text-sm font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
              {label}
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
            </button>
          ))}
        </div>
      </details>
    </>
  )
}

function DecisionQuestions({
  intent,
  transactionKind,
  selectedTarget,
  onIntentChange,
  onTransactionKindChange,
  onTargetChange,
}: {
  intent: AddIntent | null
  transactionKind: TransactionKind | null
  selectedTarget: MovementAddTarget | null
  onIntentChange: (intent: AddIntent) => void
  onTransactionKindChange: (kind: TransactionKind) => void
  onTargetChange: (target: MovementAddTarget) => void
}) {
  const choiceClass = (selected: boolean) => cn(
    'rounded-lg border px-3 py-2 text-sm font-medium transition-colors',
    selected
      ? 'border-primary bg-primary/10 text-foreground'
      : 'border-border text-muted-foreground hover:bg-muted/50',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
  )

  return (
    <div className="space-y-4">
      <section className="space-y-1.5">
        <Label>O que você quer registrar?</Label>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Quando acontece">
          {INTENT_OPTIONS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={intent === value}
              onClick={() => onIntentChange(value)}
              className={choiceClass(intent === value)}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {intent && (
        <section
          key={intent}
          className={cn('space-y-1.5', PROGRESSIVE_REVEAL_CLASS)}
        >
          <Label>{intent === 'happened' ? 'O que aconteceu?' : 'O que vai acontecer?'}</Label>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tipo de movimentação">
            {TARGETS[intent].map(({ target, title }) => {
              const selected = intent === 'happened'
                ? transactionKind === target
                : selectedTarget === target
              return (
                <button
                  key={target}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => intent === 'happened'
                    ? onTransactionKindChange(target as TransactionKind)
                    : onTargetChange(target)}
                  className={choiceClass(selected)}
                >
                  {title}
                </button>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}

export function MovementsAddFlow({ mobileDock = false }: { mobileDock?: boolean }) {
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const routeAddTarget = mobileDock ? null : parseMovementAddTarget(searchParams.get('add'))
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [intent, setIntent] = useState<AddIntent | null>(null)
  const [transactionKind, setTransactionKind] = useState<TransactionKind | null>(null)
  const [selectedTarget, setSelectedTarget] = useState<MovementAddTarget | null>(null)
  const [footerHost, setFooterHost] = useState<HTMLDivElement | null>(null)
  const pendingCreateTarget = useRef<MovementAddTarget | null>(null)
  const pendingDestination = useRef<string | null>(null)
  const handledRouteAdd = useRef<string | null>(null)

  useEffect(() => {
    if (!routeAddTarget) {
      handledRouteAdd.current = null
      return
    }
    const key = `${pathname}:${routeAddTarget}`
    if (handledRouteAdd.current === key) return
    handledRouteAdd.current = key

    const happened = routeAddTarget === 'expense' || routeAddTarget === 'income'
    setIntent(happened ? 'happened' : 'upcoming')
    setTransactionKind(happened ? routeAddTarget : null)
    setSelectedTarget(happened ? null : routeAddTarget)
    setOpen(true)

    const next = new URLSearchParams(searchParams.toString())
    next.delete('add')
    const query = next.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }, [pathname, routeAddTarget, router, searchParams])

  const resetDecisions = () => {
    setIntent(null)
    setTransactionKind(null)
    setSelectedTarget(null)
    pendingCreateTarget.current = null
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (mobileDock && !nextOpen && isSaving) return
    if (nextOpen) resetDecisions()
    setOpen(nextOpen)
  }

  const handleOpenChangeComplete = (nextOpen: boolean) => {
    if (nextOpen) return
    resetDecisions()
    const destination = pendingDestination.current
    pendingDestination.current = null
    if (destination) router.push(destination, { scroll: false })
  }

  const handleCreated = () => {
    const target = pendingCreateTarget.current
    if (!target) return
    if (!mobileDock) {
      pendingDestination.current = movementPostCreateDestination(
        target,
        pathname,
        searchParams.toString(),
      )
    }
    setOpen(false)
  }

  const transactionMutation = useCreateTransactionMutation()
  const debtMutation = useCreateDebtMutation(handleCreated)
  const receivableMutation = useCreateReceivableMutation(handleCreated)
  const isSaving = transactionMutation.isPending || debtMutation.isPending || receivableMutation.isPending

  const selectQuickTarget = (target: MovementAddTarget) => {
    const happened = target === 'expense' || target === 'income'
    setIntent(happened ? 'happened' : 'upcoming')
    setTransactionKind(happened ? target : null)
    setSelectedTarget(happened ? null : target)
  }

  const openRegistration = (href: string) => {
    const params = new URLSearchParams(pathname === href ? searchParams.toString() : '')
    params.set('criar', '1')
    pendingDestination.current = `${href}?${params}`
    setOpen(false)
  }

  const handleIntentChange = (nextIntent: AddIntent) => {
    if (intent !== nextIntent) {
      setTransactionKind(null)
      setSelectedTarget(null)
    }
    setIntent(nextIntent)
  }

  const decisionQuestions = (
    <DecisionQuestions
      intent={intent}
      transactionKind={transactionKind}
      selectedTarget={selectedTarget}
      onIntentChange={handleIntentChange}
      onTransactionKindChange={(kind) => {
        setSelectedTarget(null)
        setTransactionKind(kind)
      }}
      onTargetChange={(target) => setSelectedTarget(target)}
    />
  )

  const activeTarget: MovementAddTarget | null = intent === 'happened'
    ? transactionKind
    : intent === 'upcoming'
      ? selectedTarget
      : null
  const showingForm = activeTarget !== null
  const quickLabel = QUICK_TARGETS.find(({ target }) => target === activeTarget)?.label
  const formTitle = activeTarget === 'expense' ? 'Nova despesa' : activeTarget === 'income' ? 'Nova receita' : quickLabel

  const handleTransactionSubmit = async (data: Parameters<typeof transactionMutation.mutateAsync>[0]) => {
    pendingCreateTarget.current = transactionKind
    await transactionMutation.mutateAsync(data)
  }

  const handleDebtSubmit = async (data: Parameters<typeof debtMutation.mutateAsync>[0]) => {
    pendingCreateTarget.current = 'debt'
    await debtMutation.mutateAsync(data)
  }

  const handleReceivableSubmit = async (data: Parameters<typeof receivableMutation.mutateAsync>[0]) => {
    pendingCreateTarget.current = 'receivable'
    await receivableMutation.mutateAsync(data)
  }

  return (
    <Sheet
      open={open}
      onOpenChange={handleOpenChange}
      onOpenChangeComplete={handleOpenChangeComplete}
    >
      <SheetTrigger render={mobileDock ? (
        <Button aria-label="Adicionar" className="mx-1 size-12 rounded-xl p-0 active:bg-brand-primary/80 aria-expanded:bg-brand-primary/80 motion-safe:active:scale-95"><Plus className="size-6" aria-hidden="true" /></Button>
      ) : (
        <Button className="hidden md:inline-flex"><Plus aria-hidden="true" />Adicionar</Button>
      )} />
      <SheetContent
        side={mobileDock ? 'bottom' : 'right'}
        className={cn('flex w-full flex-col gap-0 p-0', mobileDock
          ? 'max-h-[92dvh] rounded-t-2xl pb-[env(safe-area-inset-bottom)]'
          : 'sm:max-w-md', mobileDock && activeTarget && 'data-[side=bottom]:h-[92dvh]')}
        showCloseButton
      >
        <SheetHeader className={cn('shrink-0 gap-1 border-b border-border px-5 py-5 pr-14 sm:px-6', showingForm && 'flex-row items-center gap-2 py-2.5 pl-2 sm:pl-4')}>
          {showingForm && (
            <Button variant="ghost" type="button" className="size-11" aria-label="Tipos de registro" onClick={resetDecisions} disabled={isSaving}>
              <ArrowLeft aria-hidden="true" />
            </Button>
          )}
          <SheetTitle className="text-lg leading-snug font-extrabold">{formTitle ?? (mobileDock ? 'Adicionar' : 'Adicionar movimentação')}</SheetTitle>
          <SheetDescription className={showingForm ? 'sr-only' : undefined}>
            {activeTarget ? TARGET_DESCRIPTIONS[activeTarget] : intent ? INTENT_DESCRIPTIONS[intent] : 'Escolha uma opção para continuar.'}
          </SheetDescription>
        </SheetHeader>

        <div className={cn(DRAWER_SCROLL_REGION_CLASS, 'flex flex-col gap-4 py-5', mobileDock ? 'px-4' : 'px-6')}>
          {!showingForm && (mobileDock ? <QuickCreateChoices onSelect={selectQuickTarget} onOpenRegistration={openRegistration} /> : decisionQuestions)}

        {activeTarget && footerHost && (activeTarget === 'expense' || activeTarget === 'income' ? (
          <TransactionSheet
            key={activeTarget}
            open={open}
            onOpenChange={handleOpenChange}
            editTarget={null}
            onSubmit={handleTransactionSubmit}
            onCreateComplete={handleCreated}
            timeZone={user?.timeZone}
            initialKind={activeTarget}
            embedded
            scrollManagedByParent
            embeddedFooterHost={footerHost}
          />
        ) : activeTarget === 'debt' ? (
          <DebtSheet
            open={open}
            onOpenChange={handleOpenChange}
            editTarget={null}
            editScope={null}
            timeZone={user?.timeZone}
            embedded
            scrollManagedByParent
            embeddedFooterHost={footerHost}
            onSubmit={async (data) => { await handleDebtSubmit(data) }}
          />
        ) : (
          <ReceivableSheet
            open={open}
            onOpenChange={handleOpenChange}
            editTarget={null}
            editScope={null}
            timeZone={user?.timeZone}
            mode="receivable"
            embedded
            scrollManagedByParent
            embeddedFooterHost={footerHost}
            onSubmit={async (data) => { await handleReceivableSubmit(data) }}
          />
        ))}
        </div>

        {activeTarget ? (
          <div className="shrink-0 border-t border-border">
            <div ref={setFooterHost} className="contents" />
          </div>
        ) : !mobileDock ? (
          <SheetFooter className="shrink-0 border-t border-border px-6 py-4">
            <SheetClose render={<Button type="button" variant="outline">Cancelar</Button>} />
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
