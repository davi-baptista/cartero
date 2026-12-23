'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronRight, CircleUserRound, LogOut, Menu } from 'lucide-react'
import { MovementsAddFlow } from '@/app/(dashboard)/movements/movements-add-flow'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useSidebar } from '@/components/ui/sidebar'
import { navSections } from '@/lib/dashboard-navigation'
import { isNavItemActive } from '@/lib/nav-active-route'
import { cn } from '@/lib/utils'

type DashboardDestination = (typeof navSections)[number]['items'][number]

const destinations = navSections.flatMap<DashboardDestination>(({ items }) => items)
const primaryDestinations = destinations.filter(({ href }) => (
  href === '/overview' || href === '/movements' || href === '/banks' || href === '/persons'
))
const moreDestinations = [
  ...destinations.filter(({ href }) => href === '/budget'),
  ...destinations.filter(({ href }) => href === '/recurring' || href === '/commitments' || href === '/projects' || href === '/categories'),
  { href: '/profile', label: 'Meu perfil', icon: CircleUserRound },
]

const navItemClass = 'relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-0.5 pb-1 text-[10px] leading-none font-bold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:text-xs'
const currentNavItemClass = 'text-primary hover:text-primary after:pointer-events-none after:absolute after:inset-x-0 after:bottom-1 after:mx-auto after:h-0.5 after:w-4 after:rounded-full after:bg-current after:content-[\'\']'

function MobileDestination({ item, pathname }: { item: DashboardDestination; pathname: string }) {
  const { href, label, icon: Icon } = item
  const active = isNavItemActive(href, pathname)
  const text = href === '/movements' ? 'Movimentos' : label
  const content = (
    <>
      <Icon className="size-5" aria-hidden="true" />
      <span>{text}</span>
    </>
  )

  return active ? (
    <button type="button" aria-current="page" className={cn(navItemClass, currentNavItemClass)}>{content}</button>
  ) : (
    <Link href={href} className={navItemClass}>{content}</Link>
  )
}

export function DashboardMobileNav({ pathname, onLogout }: { pathname: string; onLogout: () => Promise<void> }) {
  const { isMobile } = useSidebar()
  return isMobile ? <MobileNavContent pathname={pathname} onLogout={onLogout} /> : null
}

function MobileNavContent({ pathname, onLogout }: { pathname: string; onLogout: () => Promise<void> }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuActive = moreDestinations.some(({ href }) => isNavItemActive(href, pathname))

  return (
    <nav aria-label="Navegação principal" className="shrink-0 border-t bg-sidebar pb-[env(safe-area-inset-bottom)] md:hidden">
      <div className="mx-auto grid w-full max-w-lg grid-cols-[minmax(44px,1fr)_minmax(62px,1.2fr)_auto_repeat(3,minmax(44px,0.733fr))] items-center px-2 py-1">
        {primaryDestinations.slice(0, 2).map((item) => <MobileDestination key={item.href} item={item} pathname={pathname} />)}
        <MovementsAddFlow mobileDock />
        {primaryDestinations.slice(2).map((item) => <MobileDestination key={item.href} item={item} pathname={pathname} />)}

        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger
            render={
              <button type="button" aria-label="Mais opções" className={cn(navItemClass, 'aria-expanded:bg-muted', menuActive && currentNavItemClass)}>
                <Menu className="size-5" aria-hidden="true" />
              </button>
            }
          />
          <SheetContent side="bottom" className="max-h-[90dvh] gap-0 rounded-t-2xl pb-[env(safe-area-inset-bottom)]">
            <SheetHeader className="shrink-0 px-5 pt-5 pb-3">
              <SheetTitle className="text-lg font-extrabold tracking-tight">Menu</SheetTitle>
              <SheetDescription className="sr-only">Outras áreas do Cartero</SheetDescription>
            </SheetHeader>
            <div className="min-h-0 overflow-y-auto overscroll-contain px-3 pb-2">
              {moreDestinations.map(({ href, label, icon: Icon }) => {
                const active = isNavItemActive(href, pathname)
                const className = cn('flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring', active && 'bg-accent text-accent-foreground')
                const content = <>
                  <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="flex-1">{label}</span>
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                </>

                return active ? (
                  <button key={href} type="button" aria-current="page" className={className} onClick={() => setMenuOpen(false)}>{content}</button>
                ) : (
                  <Link key={href} href={href} className={className} onClick={() => setMenuOpen(false)}>{content}</Link>
                )
              })}
              <div className="mt-2 border-t px-1 pt-2">
                <Button variant="ghost" className="h-11 justify-start px-2 text-muted-foreground" onClick={() => { setMenuOpen(false); void onLogout() }}>
                  <LogOut aria-hidden="true" /> Sair
                </Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  )
}
