'use client'

import { forwardRef } from 'react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

interface CurrencyInputProps {
  value: number
  onChange: (value: number) => void
  id?: string
  placeholder?: string
  className?: string
  emphasized?: boolean
  disabled?: boolean
  'aria-invalid'?: boolean
}

function formatCents(cents: number): string {
  const clamped = Math.max(0, cents)
  const reais = Math.floor(clamped / 100)
  const centavos = clamped % 100
  return `${reais.toLocaleString('pt-BR')},${String(centavos).padStart(2, '0')}`
}

export function currencyBackspaceValue(cents: number, hasSelection: boolean): number {
  if (hasSelection) return 0
  return Math.floor(Math.max(0, cents) / 10)
}

export const CurrencyInput = forwardRef<HTMLInputElement, CurrencyInputProps>(
  function CurrencyInput({ value, onChange, emphasized = false, className, ...props }, ref) {
    const cents = Math.round(value * 100)

    function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
      const digits = e.target.value.replace(/\D/g, '')
      const nextCents = digits === '' ? 0 : Number(digits)
      onChange(nextCents / 100)
    }

    function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
      if (e.key === 'Backspace') {
        e.preventDefault()
        const nextCents = currencyBackspaceValue(cents, e.currentTarget.selectionStart !== e.currentTarget.selectionEnd)
        onChange(nextCents / 100)
      } else if (e.key === 'Delete') {
        e.preventDefault()
        onChange(0)
      }
    }

    function selectAll(e: React.SyntheticEvent<HTMLInputElement>) {
      e.currentTarget.select()
    }

    const input = (
      <Input
        ref={ref}
        inputMode="numeric"
        value={formatCents(cents)}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onFocus={selectAll}
        onClick={selectAll}
        {...props}
        className={cn(emphasized && 'h-16 bg-card pl-12 text-3xl font-extrabold tracking-tight tabular-nums md:text-3xl dark:bg-card', className)}
      />
    )

    if (!emphasized) return input

    return (
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-base font-bold text-muted-foreground" aria-hidden="true">R$</span>
        {input}
      </div>
    )
  },
)
