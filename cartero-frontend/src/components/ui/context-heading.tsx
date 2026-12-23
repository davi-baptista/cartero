'use client'

import { Info } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

type ContextHeadingProps = {
  title: string
  description: string
  infoContent?: string
  infoLabel?: string
  level?: 1 | 2
  descriptionClassName?: string
  className?: string
  actions?: ReactNode
  actionsClassName?: string
}

export function ContextHeading({ title, description, infoContent, infoLabel, level = 2, descriptionClassName, className, actions, actionsClassName }: ContextHeadingProps) {
  const Heading = level === 1 ? 'h1' : 'h2'
  const page = level === 1

  const content = (
    <div className={cn('min-w-0', page ? 'sm:flex-1' : className)}>
      <div className="inline-flex max-w-full items-center gap-0.5">
        <Heading className={cn('min-w-0 wrap-anywhere', page ? 'text-3xl font-extrabold tracking-tight sm:text-4xl' : 'text-sm font-bold')}>{title}</Heading>
        {infoContent && infoLabel && (
          <Popover>
            <PopoverTrigger render={<Button type="button" variant="ghost" size="icon-sm" className="shrink-0" aria-label={infoLabel} />}>
              <Info className="size-4" aria-hidden="true" />
            </PopoverTrigger>
            <PopoverContent side="bottom" align="start" className="max-w-xs text-sm">{infoContent}</PopoverContent>
          </Popover>
        )}
      </div>
      <p className={cn('text-sm text-muted-foreground', page ? 'mt-1' : 'mt-0.5 font-medium', descriptionClassName)}>{description}</p>
    </div>
  )

  if (!page) return content

  return (
    <header className={cn('flex min-w-0 flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between', className)}>
      {content}
      {actions && <div className={cn('flex flex-wrap items-center gap-2 sm:shrink-0', actionsClassName)}>{actions}</div>}
    </header>
  )
}
