import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { checkToken } from '@/lib/auth'

export function middleware(req: NextRequest) {
  const p = req.nextUrl.pathname
  if (p === '/login' || p === '/api/login' || p === '/api/logout' || p === '/api/me')
    return NextResponse.next()

  const user = checkToken(req.cookies.get('session')?.value)

  if (p.startsWith('/api/')) {
    if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
    return NextResponse.next()
  }

  if (!user) {
    const url = req.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
