'use client'

import { Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { Button } from '@/components/ui/button'

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const dark = resolvedTheme === 'dark'

  return (
    <Button
      type="button"
      variant="outline"
      aria-label="Modo escuro"
      aria-pressed={dark}
      title="Modo escuro"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      className="size-11 rounded-xl text-muted-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground sm:h-9 sm:w-auto sm:px-3"
    >
      <Sun aria-hidden="true" className="size-4 dark:hidden" />
      <Moon aria-hidden="true" className="hidden size-4 dark:block" />
      <span className="hidden sm:inline">Modo escuro</span>
    </Button>
  )
}
