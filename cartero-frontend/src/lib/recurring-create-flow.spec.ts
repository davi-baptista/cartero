import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  EMPTY_RECURRING_CREATE_CHOICE,
  recurringCreateTarget,
  selectRecurringExpenseMode,
  selectRecurringKind,
} from './recurring-create-choice'

const flow = readFileSync(new URL('../app/(dashboard)/recurring/recurring-client.tsx', import.meta.url), 'utf8')
const movementFlow = readFileSync(new URL('../app/(dashboard)/movements/movements-add-flow.tsx', import.meta.url), 'utf8')
const movementShell = readFileSync(new URL('../app/(dashboard)/movements/movements-shell.tsx', import.meta.url), 'utf8')
const income = readFileSync(new URL('../app/(dashboard)/recurring/income-panel.tsx', import.meta.url), 'utf8')
const automatic = readFileSync(new URL('../app/(dashboard)/recurring/subscription-panel.tsx', import.meta.url), 'utf8')
const manual = readFileSync(new URL('../app/(dashboard)/recurring/manual-expense-panel.tsx', import.meta.url), 'utf8')
const incomeForm = readFileSync(new URL('../app/(dashboard)/income/recurring-income-sheet.tsx', import.meta.url), 'utf8')
const automaticForm = readFileSync(new URL('../app/(dashboard)/subscriptions/subscription-sheet.tsx', import.meta.url), 'utf8')
const manualForm = readFileSync(new URL('../app/(dashboard)/recurring/recurring-expense-sheet.tsx', import.meta.url), 'utf8')
const movementForm = readFileSync(new URL('../app/(dashboard)/transactions/transaction-sheet.tsx', import.meta.url), 'utf8')
const bankCreate = readFileSync(new URL('../components/financial/inline-bank-create.tsx', import.meta.url), 'utf8')
const categoryCreate = readFileSync(new URL('../components/financial/inline-category-create.tsx', import.meta.url), 'utf8')
const paymentMethods = readFileSync(new URL('../components/financial/payment-method-choice.tsx', import.meta.url), 'utf8')

describe('Recurring create drawer', () => {
  it('opens the one shared Sheet directly from the only Add button, without chooser dialogs', () => {
    expect(flow.match(/aria-label="Adicionar recorrência"/g)).toHaveLength(1)
    expect(flow).toContain('onClick={() => handleOpenChange(true)}')
    expect(flow).toContain('<Sheet open={open} onOpenChange={handleOpenChange} onOpenChangeComplete={handleOpenChangeComplete}>')
    expect(flow).not.toContain('<Dialog')
    expect(flow).toContain("activeTarget ? CREATE_TITLES[activeTarget] : 'Adicionar recorrência'")
    expect(flow).toContain('aria-label="Voltar à escolha da recorrência"')
    expect(flow).toContain('Escolha uma opção para continuar.')
  })

  it('uses the same segmented control treatment as Movements for both questions', () => {
    for (const token of ['rounded-lg border px-3 py-2 text-sm font-medium transition-colors', 'border-primary bg-primary/10 text-foreground', 'border-border text-muted-foreground hover:bg-muted/50', 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring']) {
      expect(flow).toContain(token)
      expect(movementFlow).toContain(token)
    }
    expect(flow).toContain('O que você quer cadastrar?')
    expect(flow).toContain('Como essa despesa funciona?')
    expect(flow).toContain('aria-pressed={kind === \'income\'}')
    expect(flow).toContain('aria-pressed={kind === \'expense\'}')
    expect(flow).toContain('aria-pressed={expenseMode === \'automatic\'}')
    expect(flow).toContain('aria-pressed={expenseMode === \'manual\'}')
    expect(flow).not.toContain('Receita recorrente</span>')
  })

  it('keeps every form inside the same drawer and places its own CTA in the fixed footer', () => {
    expect(flow).toContain('ref={setFormHost}')
    expect(flow).toContain('ref={setFooterHost}')
    expect(flow).toContain("createTarget={open && activeTarget === 'income'}")
    expect(flow).toContain("createTarget={open && activeTarget === 'automatic'}")
    expect(flow).toContain("createTarget={open && activeTarget === 'manual'}")
    for (const panel of [income, automatic, manual]) {
      expect(panel).toContain('createPortal(')
      expect(panel).toContain('embedded embeddedFooterHost={footerHost}')
    }
    expect(automatic).toContain('onSubmit={handleEditSubmit}')
    expect(automatic).toContain('onSubmit={handleCreateSubmit} embedded')
    for (const form of [incomeForm, automaticForm, manualForm]) {
      expect(form).toContain('if (embedded) return')
      expect(form).toContain('createPortal(footer, embeddedFooterHost)')
    }
    expect(incomeForm).toContain('Salvar renda')
    expect(automaticForm).toContain('Salvar despesa')
    expect(manualForm).toContain('Salvar despesa')
  })

  it('resets an abandoned modality and never selects a target before the final choice', () => {
    expect(recurringCreateTarget(EMPTY_RECURRING_CREATE_CHOICE)).toBeNull()
    const incomeChoice = selectRecurringKind(EMPTY_RECURRING_CREATE_CHOICE, 'income')
    expect(recurringCreateTarget(incomeChoice)).toBe('income')
    const expenseChoice = selectRecurringKind(incomeChoice, 'expense')
    expect(recurringCreateTarget(expenseChoice)).toBeNull()
    expect(recurringCreateTarget(selectRecurringExpenseMode(expenseChoice, 'automatic'))).toBe('automatic')
    expect(recurringCreateTarget(selectRecurringExpenseMode(expenseChoice, 'manual'))).toBe('manual')
    const backToIncome = selectRecurringKind(selectRecurringExpenseMode(expenseChoice, 'manual'), 'income')
    expect(backToIncome.expenseMode).toBeNull()
    expect(recurringCreateTarget(selectRecurringKind(backToIncome, 'expense'))).toBeNull()
    expect(flow).toContain("!activeTarget && kind === 'expense' ? <section")
    expect(flow).toContain('activeTarget ? <div')
  })

  it('makes both creation types available from either tab and preserves the approved headings', () => {
    expect(flow).toContain('<TabsContent value="income" keepMounted')
    expect(flow).toContain('<TabsContent value="expenses" keepMounted')
    expect(flow.indexOf('onClick={() => handleOpenChange(true)}')).toBeLessThan(flow.indexOf('<Tabs value={tab}'))
    expect(flow).toContain('title="Receitas recorrentes"')
    expect(flow).toContain('Salários e outras entradas que se repetem.')
    expect(flow).toContain('title="Despesas recorrentes"')
    expect(flow).toContain('Aluguel, assinaturas e outras contas que se repetem.')
    expect(flow).toContain('infoLabel="Sobre receitas recorrentes"')
    expect(flow).toContain('infoLabel="Sobre despesas recorrentes"')
    expect(flow).toContain('infoContent="Cadastre entradas que se repetem, como salário e aluguel recebido. Elas ficam previstas até você registrar o recebimento."')
    expect(flow).toContain('infoContent="Cadastre contas que se repetem, como aluguel, internet e assinaturas. Algumas são lançadas automaticamente; outras ficam em aberto até você registrar o pagamento."')
    expect(flow.match(/<ContextHeading\s+title="(?:Receitas|Despesas) recorrentes"/g)).toHaveLength(2)
  })

  it('uses the Movements tab treatment with URL state and the shared financial row shell', () => {
    expect(movementShell).toContain('movementViewLinkClass(active)')
    expect(flow).toContain('movementViewLinkClass(tab === \'income\')')
    expect(flow).toContain('movementViewLinkClass(tab === \'expenses\')')
    expect(movementShell).toContain('max-w-md rounded-xl border bg-muted/40 p-1')
    expect(flow).toContain('max-w-md rounded-xl border bg-muted/40 p-1')
    expect(flow).toContain('onValueChange={(value) => setTab(')
    expect(flow).toContain("searchParams.get('tab') === 'expenses'")
    expect(flow).toContain("params.set('tab', nextTab)")
    expect(flow).toContain('router.push(`${pathname}?${params.toString()}`, { scroll: false })')
    for (const panel of [income, automatic, manual]) {
      expect(panel).toContain('FinancialListRow')
      expect(panel).toContain('MotionRow')
    }
    expect(income).toContain('A RECEBER')
    expect(income).toContain('PAUSADA')
    expect(income).toContain("presentation?.tone === 'overdue'")
    expect(automatic).toContain('nextCharge')
    expect(automatic).toContain('TRANSACTION_TYPE_LABELS')
    expect(manual).toContain('A PAGAR')
    expect(manual).toContain('Em atraso')
  })

  it('shows only the selected drawer explanations', () => {
    expect(flow.match(/<SheetDescription\b/g)).toHaveLength(1)
    expect(flow).toContain("<SheetDescription className={activeTarget ? 'sr-only' : undefined}>")
    expect(flow).not.toContain('{kind ? <p')
    expect(flow).not.toContain('{expenseMode ? <p')
    expect(flow).toContain("kind === 'expense' ? <section")
    expect(flow).toContain('<Sheet open={open} onOpenChange={handleOpenChange}')
    expect(flow).toContain('Lançamento automático')
    expect(flow).toContain('Eu marco como pago')
    expect(flow).toContain('O gasto é lançado automaticamente.')
    expect(flow).toContain('A conta fica em aberto até você marcar como paga.')
  })

  it('keeps the manual rule simple while persisting description and preserving legacy person on edit', () => {
    expect(manualForm).toContain('Descrição (opcional)')
    expect(manualForm).toContain('description: description.trim() || null')
    expect(manualForm).not.toContain('Credor</Label>')
    expect(manualForm).not.toContain('Pessoa vinculada')
    expect(manualForm).not.toContain('personId:')
  })

  it('uses full-width automatic controls and the Movements contextual creators', () => {
    expect(automaticForm).toContain('<PaymentMethodChoice')
    expect(automaticForm).toContain('className="w-full" aria-label="Categoria"')
    expect(automaticForm).toContain('className="w-full" aria-label="Dia da cobrança"')
    expect(automaticForm).toContain('<CompetenceMonthYearFields')
    expect(automaticForm).toContain('<InlineBankCreate')
    expect(automaticForm).toContain('<InlineCategoryCreate')
    expect(movementForm).toContain('<InlineBankCreate')
    expect(movementForm).toContain('<InlineCategoryCreate')
    expect(movementForm).toContain('<PaymentMethodChoice')
    expect(bankCreate).toContain('Criar banco')
    expect(categoryCreate).toContain('Criar categoria')
    expect(bankCreate).toContain("setQueryData<Bank[]>(['banks']")
    expect(categoryCreate).toContain("setQueryData<Category[]>(['categories']")
    expect(paymentMethods).toContain('PAYMENT_METHODS.map')
    expect(automaticForm).toContain('Primeira competência')
    expect(automaticForm).toContain('Salvar despesa')
  })

  it('reveals automatic fields after a payment method and shares the competence control', () => {
    expect(automaticForm).toContain('type: undefined')
    expect(automaticForm).toContain('onChange={field.onChange}')
    expect(automaticForm).toContain('{(isEdit || hasPaymentMethod) &&')
    expect(automaticForm).toContain('disabled={isSubmitting || !hasPaymentMethod || !categoryId || !isValid}')
    expect(incomeForm).toContain('<CompetenceMonthYearFields')
    expect(manualForm).toContain('<CompetenceMonthYearFields')
    expect(automaticForm).toContain('<CompetenceMonthYearFields')
    expect(automaticForm).not.toContain('cycleOptions(')
  })

  it('follows Movements optional bank disclosure without weakening credit validation', () => {
    expect(automaticForm).toContain('onClick={() => setShowOptionalBank(true)}')
    expect(automaticForm).toContain("setValue('bankId', undefined, { shouldDirty: true, shouldValidate: true })")
    expect(automaticForm).toContain('bankIsRequired ? bankField : null')
    expect(automaticForm).toContain('!bankIsRequired ? bankField : null')
    expect(movementForm).toContain('Adicionar banco (opcional)')
    expect(automatic).toContain('bankId: bankId || null')
  })

  it('keeps category empty until the user chooses or creates one', () => {
    expect(automaticForm).toContain("categoryId: z.string().min(1, 'Selecione uma categoria')")
    expect(automaticForm).toContain("categoryId: ''")
    expect(automaticForm).toContain('placeholder="Selecione uma categoria"')
    expect(automaticForm).not.toContain('Assinatura (padrão)')
    expect(automaticForm).toContain("setValue('categoryId', category.id, { shouldDirty: true, shouldValidate: true })")
    expect(automaticForm).toContain('!!categoryId &&')
  })
})
