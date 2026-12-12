'use client'

import type { ComponentProps, CSSProperties } from 'react'
import { Check, CircleAlert, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const particles = [
  [-36, -18, '#e5d7ff'], [-23, -27, '#baa5ff'], [-3, -22, '#ffffff'],
  [22, -25, '#e5d7ff'], [34, -12, '#a5e1c7'], [32, 11, '#ffffff'],
  [17, 21, '#baa5ff'], [-12, 24, '#a5e1c7'], [-32, 14, '#ffffff'],
] as const

export function ParticleButton({ status, disabled, className, children, ...props }: ComponentProps<typeof Button> & {
  status: 'idle' | 'pending' | 'success' | 'error'
}) {
  return (
    <Button
      {...props}
      disabled={disabled || status === 'pending' || status === 'success'}
      aria-busy={status === 'pending'}
      className={cn('relative min-w-32', status === 'success' && 'disabled:opacity-100', className)}
    >
      {status === 'pending' && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {status === 'success' && <Check className="size-4" aria-hidden="true" />}
      {status === 'error' && <CircleAlert className="size-4" aria-hidden="true" />}
      <span aria-live="polite">{status === 'pending' ? 'Salvando…' : status === 'success' ? 'Salvo' : status === 'error' ? 'Tentar novamente' : children}</span>
      {status === 'success' && (
        <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 motion-reduce:hidden">
          {particles.map(([x, y, color]) => (
            <span
              key={x}
              className="transaction-save-particle absolute size-1.5 rounded-full"
              style={{ '--particle-x': `${x}px`, '--particle-y': `${y}px`, backgroundColor: color } as CSSProperties}
            />
          ))}
        </span>
      )}
    </Button>
  )
}
