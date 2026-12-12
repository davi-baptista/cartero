import Image from 'next/image'
import { cn } from '@/lib/utils'

export function CarteroBrand({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)} aria-label="Cartero" role="img">
      <Image src="/logo-vertical-sem-nome.png" alt="" width={32} height={32} className="size-8 shrink-0" unoptimized />
      <span className="text-2xl font-extrabold tracking-[-0.035em] text-foreground group-data-[collapsible=icon]:hidden">cartero</span>
    </div>
  )
}
