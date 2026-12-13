import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

export function FormDetails({ children, summary }: { children: ReactNode; summary?: string }) {
  return (
    <details className="group border-t border-border">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md text-sm font-semibold text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <span className="flex-1">Mais detalhes</span>
        {summary && <span className="max-w-[45%] truncate text-xs text-primary">{summary}</span>}
        <ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-3 pb-1">
        {children}
      </div>
    </details>
  )
}
