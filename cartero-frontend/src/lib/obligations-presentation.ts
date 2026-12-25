import { parseDateOnly } from '@/lib/date'
import { formatCurrency } from '@/lib/formatters'
import { timingUrgency } from '@/lib/invoice-timing'
import { SETTLEMENT_STATUS_TEXT, type SettlementStatus } from '@/lib/settlement-status'

export function obligationDateTone(status: SettlementStatus, dueDate: string | null, today: string) {
  if (status === 'overdue') return SETTLEMENT_STATUS_TEXT.overdue
  if (status === 'pending' && dueDate && timingUrgency(parseDateOnly(dueDate), parseDateOnly(today)) !== 'later') {
    return SETTLEMENT_STATUS_TEXT.pending
  }
  return 'text-muted-foreground'
}

export function formatObligationSectionNet(value: string) {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return 'Indisponível'
  if (amount === 0) return formatCurrency(0)
  if (amount > 0) return `+${formatCurrency(amount)} a receber`
  return `−${formatCurrency(Math.abs(amount))} a pagar`
}

export function isZeroObligationAmount(value: string) {
  return /^[-+]?0+(?:\.0+)?$/.test(value.trim())
}
