import { ROW_AMOUNT_CLASS, ROW_AMOUNT_TONE } from '@/components/ui/financial-list-row'
import { formatCurrency, isExpense } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import type { Transaction } from '@/types'

export function TransactionAmount({ amount, type, isRefund }: Pick<Transaction, 'amount' | 'type' | 'isRefund'>) {
  const expense = isExpense(type, isRefund)
  const formatted = formatCurrency(amount)

  return (
    <span className={cn(ROW_AMOUNT_CLASS, !expense && ROW_AMOUNT_TONE.in)}>
      {expense ? `−${formatted}` : `+ ${formatted}`}
    </span>
  )
}
