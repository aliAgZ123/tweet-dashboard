import { NextResponse } from 'next/server'
import { makeToken } from '@/lib/auth'
import users from '@/users.json'

export async function POST(req: Request) {
  try {
    const { username, password } = await req.json()
    const u = (users as any[]).find(
      x => x.username === String(username).trim() && x.password === String(password)
    )
    if (!u)
      return NextResponse.json({ error: 'نام کاربری یا رمز عبور اشتباه است' }, { status: 401 })

    const res = NextResponse.json({ ok: true, username: u.username })
    res.cookies.set('session', makeToken(u.username), {
      httpOnly: true,
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
      sameSite: 'lax',
    })
    return res
  } catch {
    return NextResponse.json({ error: 'خطا در ورود' }, { status: 400 })
  }
}
