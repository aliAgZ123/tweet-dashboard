'use client'

import { useState } from 'react'

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async () => {
    setLoading(true)
    setError('')
    try {
      const r = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const d = await r.json()
      if (!r.ok) setError(d?.error ?? 'خطا')
      else window.location.href = '/'
    } catch {
      setError('خطا در اتصال')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="login-wrap">
      <div className="login-card">
        <div className="login-logo">
          <svg viewBox="0 0 24 24" className="x-logo">
            <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
          </svg>
        </div>
        <h1 className="login-title">داشبورد تحلیل توییتر</h1>
        <p className="login-sub">برای ورود، نام کاربری و رمز عبور رو وارد کن</p>

        <label className="login-label">نام کاربری</label>
        <input
          className="login-input"
          placeholder="کص پت اعظم"
          value={username}
          onChange={e => setUsername(e.target.value)}
        />

        <label className="login-label">رمز عبور</label>
        <div className="pass-wrap">
          <input
            className="login-input"
            type={showPass ? 'text' : 'password'}
            placeholder="••••••••"
            value={password}
            onChange={e => setPassword(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && submit()}
          />
          <button
            type="button"
            className="eye-btn"
            onClick={() => setShowPass(!showPass)}
            title={showPass ? 'پنهان کردن رمز' : 'نمایش رمز'}
          >
            {showPass ? '🙈' : '👁️'}
          </button>
        </div>

        {error && <div className="login-error">{error}</div>}

        <button className="login-btn" onClick={submit} disabled={loading}>
          {loading ? '...' : 'ورود 🔐'}
        </button>
      </div>
    </main>
  )
}
