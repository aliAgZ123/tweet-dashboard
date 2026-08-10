'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'

export default function UserBar() {
  const [user, setUser] = useState<string | null>(null)
  const pathname = usePathname()

  useEffect(() => {
    if (pathname === '/login') {
      setUser(null)
      return
    }
    fetch('/api/me')
      .then(r => (r.ok ? r.json() : null))
      .then(d => setUser(d?.username ?? null))
      .catch(() => {})
  }, [pathname])

  if (!user || pathname === '/login') return null

  return (
    <div className="user-bar">
      <span>👤 {user}</span>
      <button
        onClick={async () => {
          await fetch('/api/logout', { method: 'POST' })
          window.location.href = '/login'
        }}
      >
        خروج
      </button>
    </div>
  )
}
