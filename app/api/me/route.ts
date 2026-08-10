import { NextResponse } from 'next/server'
import { checkToken } from '@/lib/auth'

export async function GET(req: Request) {
  const cookie = req.headers.get('cookie') ?? ''
  const m = cookie.match(/session=([^;]+)/)
  const user = checkToken(m?.[1])
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  return NextResponse.json({ username: user })
}
