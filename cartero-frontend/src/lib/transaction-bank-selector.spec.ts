import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const SHEET = readFileSync(
  resolve(process.cwd(), 'src/app/(dashboard)/transactions/transaction-sheet.tsx'),
  'utf8',
)

describe('transaction bank selector — optional bank UX', () => {
  it('collapses optional bank into one quiet action', () => {
    expect(SHEET).toContain('Adicionar banco (opcional)')
    expect(SHEET).toContain("{showBankSelector && <Label>{expenseComposer && bankIsRequired ? 'Banco do cartão' : 'Banco'}</Label>}")
    expect(SHEET).toContain("!bankIsRequired && 'order-last'")
    expect(SHEET).not.toContain('Sem banco')
  })

  it('removes optional bank without exposing a technical sentinel', () => {
    expect(SHEET).toContain("setValue('bankId', undefined, { shouldDirty: true })")
    expect(SHEET).toContain('bankId: normalized.bankId || undefined')
    expect(SHEET).toContain('Remover banco')
  })

  it('shows bank creation only after the bank section exists', () => {
    expect(SHEET).toContain('{showBankSelector && <InlineBankCreate')
  })

  it('does not hide an existing real bank in edit mode', () => {
    expect(SHEET).toContain('setShowOptionalBank(Boolean(editTarget?.bankId && !editTarget.bank?.isSystem)')
  })

  it('starts a manual create without a default nature or payment method', () => {
    expect(SHEET).toContain('type: undefined as unknown as TransactionType')
    expect(SHEET).not.toContain('createDefaults?.type ?? TransactionType.PIX')
    expect(SHEET).toContain("setValue('type', undefined as unknown as TransactionType")
  })

  it('shows the unified expense fields before payment and keeps the selected method required to save', () => {
    expect(SHEET).toContain("const paymentMethodChoice = selectedKind === 'expense' ? (")
    expect(SHEET).toContain('<PaymentMethodChoice')
    expect(SHEET).toMatch(/\{\(movementComposer \|\| selectedType\) && \([\s\S]*\{amountField\}[\s\S]*id="title"[\s\S]*\{paymentMethodChoice\}/)
    expect(SHEET).toContain('scrollManagedByParent && PROGRESSIVE_REVEAL_CLASS')
    expect(SHEET).toMatch(/const submitButtonProps = \{[^}]*disabled: isSubmitting \|\| \(!isEditing && !selectedType\)/)
    expect(SHEET).toContain('<ParticleButton {...submitButtonProps}')
  })

  it('allows the incomplete expense state without validating a fake domain type', () => {
    expect(SHEET).toContain('type: z.enum(transactionTypeValues).optional()')
    expect(SHEET).toContain("setValue('type', undefined as unknown as TransactionType")
    expect(SHEET).toContain('if (!data.type) return')
  })

  it('maps only concrete methods to canonical transaction types', () => {
    expect(SHEET).toContain('function handleMethodChange(method: PaymentMethod)')
    expect(SHEET).toContain('applyType(method)')
    expect(SHEET).toContain('applyType(TransactionType.INCOME)')
    expect(SHEET).not.toContain("TransactionType.EXPENSE")
  })

  it('keeps expense intent independent from canonical payment type', () => {
    expect(SHEET).toContain('useState<TransactionKind | null>(null)')
    expect(SHEET).toContain('const selectedKind = entryIntent ?? undefined')
    expect(SHEET).toContain('setEntryIntent(kind)')
    expect(SHEET).toContain("setEntryIntent('expense')")
    expect(SHEET).toContain("const selectedKind = entryIntent ?? undefined")
    expect(SHEET).toContain("const paymentMethodChoice = selectedKind === 'expense' ? (")
  })
})
