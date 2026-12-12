'use client'

import { useEffect, useRef } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

/** Opens the existing form once, then removes the shortcut from browser history. */
export function useRequestedCreation(onOpen: () => void) {
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const handled = useRef(false)

  useEffect(() => {
    if (searchParams.get('criar') !== '1') {
      handled.current = false
      return
    }
    if (handled.current) return
    handled.current = true

    onOpen()
    const params = new URLSearchParams(searchParams.toString())
    params.delete('criar')
    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }, [onOpen, pathname, router, searchParams])
}
