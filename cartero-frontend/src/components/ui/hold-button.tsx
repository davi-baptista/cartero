'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const HOLD_MS = 1000

export function HoldButton({ disabled, pending, onConfirm }: {
  disabled?: boolean
  pending?: boolean
  onConfirm: () => void
}) {
  const instructionsId = useId()
  const hold = useRef<{ pointerId: number; timer: number } | null>(null)
  const [holding, setHolding] = useState(false)
  const [keyboardArmed, setKeyboardArmed] = useState(false)

  useEffect(() => () => window.clearTimeout(hold.current?.timer), [])

  const stopHolding = () => {
    if (!hold.current) return
    window.clearTimeout(hold.current.timer)
    hold.current = null
    setHolding(false)
  }

  return (
    <>
      <span id={instructionsId} className="sr-only">Mantenha pressionado para confirmar. Pelo teclado, ative duas vezes.</span>
      <Button
        type="button"
        variant="destructive"
        disabled={disabled || pending}
        aria-busy={pending || undefined}
        aria-describedby={instructionsId}
        className="relative min-h-10 min-w-44 overflow-hidden border-destructive/20 active:translate-y-0"
        onPointerDown={(event) => {
          if (event.button !== 0 || !event.isPrimary || hold.current) return
          setKeyboardArmed(false)
          setHolding(true)
          hold.current = {
            pointerId: event.pointerId,
            timer: window.setTimeout(() => {
              hold.current = null
              setHolding(false)
              onConfirm()
            }, HOLD_MS),
          }
        }}
        onPointerMove={(event) => {
          if (hold.current?.pointerId !== event.pointerId) return
          const bounds = event.currentTarget.getBoundingClientRect()
          if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) stopHolding()
        }}
        onPointerLeave={stopHolding}
        onPointerUp={stopHolding}
        onPointerCancel={stopHolding}
        onBlur={() => { stopHolding(); setKeyboardArmed(false) }}
        onKeyDown={(event) => {
          if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault()
        }}
        onClick={(event) => {
          if (event.detail !== 0 || hold.current) return
          if (keyboardArmed) {
            setKeyboardArmed(false)
            onConfirm()
          } else {
            setKeyboardArmed(true)
          }
        }}
      >
        <span
          aria-hidden="true"
          className={cn('pointer-events-none absolute inset-0 origin-left bg-destructive/20 transition-transform ease-linear', holding ? 'scale-x-100' : 'scale-x-0')}
          style={{ transitionDuration: holding ? `${HOLD_MS}ms` : '180ms' }}
        />
        <span className="relative flex items-center gap-2" aria-live="polite">
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Trash2 className="size-4" aria-hidden="true" />}
          {pending ? 'Excluindo…' : holding ? 'Continue segurando…' : keyboardArmed ? 'Confirmar exclusão' : 'Segure para excluir'}
        </span>
      </Button>
    </>
  )
}
