import {
  BANK_TRAILING_LABEL,
  BANK_TRAILING_TONE,
  bankTrailingState,
  type BankTrailingState,
} from '@/lib/bank-invoice-selection'
import { invoiceTimingClass, invoiceTimingLabel } from '@/lib/invoice-timing'
import { InvoiceStatus } from '@/types'

/** Prazo e estado compartilhados pelas listas de faturas em Bancos e no Orçamento. */

export interface InvoiceRowPresentation {
  /** Prazo abaixo do nome — "Fecha em 4d", "Venceu em 10/09/2026". */
  timingLabel: string
  /** Tom do prazo, ou string vazia para o neutro. */
  timingTone: string
  /** Estado persistido, abaixo do valor — "Fatura aberta", "Paga". */
  statusLabel: string
  /** Tom do estado. */
  statusTone: string
  state: BankTrailingState
}

/**
 * O mínimo que a apresentação precisa saber da fatura.
 *
 * `status` tipado pelo enum — `bankTrailingState` faz um `switch` exaustivo
 * sobre ele, e um `string` solto perderia a garantia de que todo estado novo
 * seja tratado.
 */
export interface PresentableInvoice {
  status: InvoiceStatus
  closeDate: string
  dueDate: string
}

/**
 * A apresentação de uma row de fatura.
 *
 * `null` representa banco sem fatura na competência: não há prazo a mostrar —
 * nenhuma data existe para contar —, e o estado é "Sem fatura".
 */
export function invoiceRowPresentation(
  invoice: PresentableInvoice | null,
  today: Date = new Date(),
): InvoiceRowPresentation {
  if (invoice === null) {
    return {
      timingLabel: '',
      timingTone: '',
      statusLabel: BANK_TRAILING_LABEL.noInvoice,
      statusTone: BANK_TRAILING_TONE.noInvoice,
      state: 'noInvoice',
    }
  }

  const state = bankTrailingState(invoice)

  return {
    timingLabel: invoiceTimingLabel(invoice, today),
    timingTone: invoiceTimingClass(invoice, today),
    statusLabel: BANK_TRAILING_LABEL[state],
    statusTone: BANK_TRAILING_TONE[state],
    state,
  }
}

/** A row tem prazo a exibir? Sem fatura, não há. */
export function hasTimingLabel(p: InvoiceRowPresentation): boolean {
  return p.timingLabel.length > 0
}
