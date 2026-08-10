'use client'

import { useEffect, useState } from 'react'
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from 'recharts'
import { format } from 'date-fns'
import { faIR } from 'date-fns/locale'
import * as XLSX from 'xlsx'
import DatePicker from 'react-multi-date-picker'
import persian from 'react-date-object/calendars/persian'
import persian_fa from 'react-date-object/locales/persian_fa'

type Tweet = {
  id: string
  text: string
  createdAt: string
  author: { username: string; name: string }
  metrics: { likes: number; retweets: number; replies: number; quotes: number }
}

const eng = (t: Tweet) =>
  t.metrics.likes + t.metrics.retweets + t.metrics.replies + t.metrics.quotes

function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function div(a: number, b: number) { return ~~(a / b) }
function mod(a: number, b: number) { return a - ~~(a / b) * b }

function jalCal(jy: number) {
  const breaks = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178]
  const bl = breaks.length
  const gy = jy + 621
  let leapJ = -14
  let jp = breaks[0]
  let jump = 0
  for (let i = 1; i < bl; i += 1) {
    const jm = breaks[i]
    jump = jm - jp
    if (jy < jm) break
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4)
    jp = jm
  }
  let n = jy - jp
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4)
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150
  const march = 20 + leapJ - leapG
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33
  let leap = mod(mod(n + 1, 33) - 1, 4)
  if (leap === -1) leap = 4
  return { leap, gy, march }
}

function g2d(gy: number, gm: number, gd: number) {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4)
    + div(153 * mod(gm + 9, 12) + 2, 5)
    + gd - 34840408
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752
  return d
}

function d2g(jdn: number) {
  let j = 4 * jdn + 139361631
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908
  const i = div(mod(j, 1461), 4) * 5 + 308
  const gd = div(mod(i, 153), 5) + 1
  const gm = mod(div(i, 153), 12) + 1
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6)
  return { gy, gm, gd }
}

function j2g(jy: number, jm: number, jd: number) {
  const r = jalCal(jy)
  return d2g(g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1)
}

function toGreg(d: any): string {
  if (!d) return ''
  if (Array.isArray(d)) d = d[0]
  if (!d) return ''
  try {
    if (typeof d.toCalendar === 'function') return d.toCalendar('gregorian').format('YYYY-MM-DD')
  } catch {}
  try {
    if (typeof d.toDate === 'function') {
      const dt = d.toDate()
      if (dt instanceof Date && !isNaN(dt.getTime())) {
        return (
          dt.getUTCFullYear() + '-' +
          String(dt.getUTCMonth() + 1).padStart(2, '0') + '-' +
          String(dt.getUTCDate()).padStart(2, '0')
        )
      }
    }
  } catch {}
  let str = ''
  try { if (typeof d.format === 'function') str = String(d.format('YYYY/MM/DD')) } catch {}
  if (!str && typeof d === 'string') str = d
  const en = str.replace(/[۰-۹]/g, (c: string) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)))
  const nums = en.split(/\D+/).filter(Boolean).map(Number)
  if (nums.length >= 3) {
    const r = j2g(nums[0], nums[1], nums[2])
    return r.gy + '-' + String(r.gm).padStart(2, '0') + '-' + String(r.gd).padStart(2, '0')
  }
  return ''
}

export default function Home() {
  const [q, setQ] = useState('bitcoin')
  const [source, setSource] = useState('auto')
  const [sort, setSort] = useState('new')
  const [live, setLive] = useState(false)
  const [from, setFrom] = useState<any>(null)
  const [to, setTo] = useState<any>(null)
  const [tweets, setTweets] = useState<Tweet[]>([])
  const [compare, setCompare] = useState<{ term: string; tweets: Tweet[] }[]>([])
  const [loading, setLoading] = useState(false)
  const [provider, setProvider] = useState('')
  const [searched, setSearched] = useState(false)

  const runSearch = async (query: string, src: string) => {
    if (!query.trim()) return
    setLoading(true)
    setSearched(true)
    try {
      const gFrom = toGreg(from)
      const gTo = toGreg(to)

      const buildUrl = (term: string) => {
        let u = '/api/search?q=' + encodeURIComponent(term) + '&source=' + src + '&sort=' + sort
        if (gFrom) u += '&from=' + gFrom
        if (gTo) u += '&to=' + gTo
        return u
      }

      const r = await fetch(buildUrl(query))
      const d = await r.json()
      if (!r.ok) throw new Error(d?.error ?? 'HTTP ' + r.status)
      setTweets(d.tweets ?? [])
      setProvider(d.provider ?? '')

      const terms = query.split(/[,،]/).map(s => s.trim()).filter(Boolean).slice(0, 4)
      if (terms.length > 1) {
        const results = await Promise.all(
          terms.map(async t => {
            try {
              const rr = await fetch(buildUrl(t))
              const dd = await rr.json()
              return { term: t, tweets: rr.ok ? (dd.tweets ?? []) : [] }
            } catch {
              return { term: t, tweets: [] }
            }
          })
        )
        setCompare(results)
      } else {
        setCompare([])
      }
    } catch (e: any) {
      alert('خطا: ' + String(e?.message ?? e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    runSearch('bitcoin', 'auto')
  }, [])

  useEffect(() => {
    if (!live) return
    const id = setInterval(() => runSearch(q, source), 60000)
    return () => clearInterval(id)
  }, [live, q, source, sort])

  const totalLikes = tweets.reduce((a, t) => a + t.metrics.likes, 0)
  const totalRT = tweets.reduce((a, t) => a + t.metrics.retweets, 0)
  const totalReplies = tweets.reduce((a, t) => a + t.metrics.replies, 0)

  const chartData = tweets
    .map(t => ({
      time: format(new Date(t.createdAt), 'd MMM HH:mm', { locale: faIR }),
      likes: t.metrics.likes,
      replies: t.metrics.replies,
    }))
    .reverse()

  const topTweets = [...tweets].sort((a, b) => eng(b) - eng(a)).slice(0, 10)

  const barData = topTweets.map((t, i) => ({
    name: '#' + (i + 1),
    likes: t.metrics.likes,
    replies: t.metrics.replies,
  }))

  const pieColors = ['#f472b6', '#34d399', '#fbbf24']
  const pieData = [
    { name: 'لایک', value: totalLikes },
    { name: 'بازنشر', value: totalRT },
    { name: 'کامنت', value: totalReplies },
  ].filter(p => p.value > 0)

  const compareData = compare.map(c => {
    const likes = c.tweets.reduce((a, t) => a + t.metrics.likes, 0)
    const replies = c.tweets.reduce((a, t) => a + t.metrics.replies, 0)
    const rts = c.tweets.reduce((a, t) => a + t.metrics.retweets, 0)
    return {
      name: c.term,
      posts: c.tweets.length,
      likes,
      replies,
      avg: c.tweets.length ? Math.round((likes + replies + rts) / c.tweets.length) : 0,
    }
  })

  const exportExcel = () => {
    const rows = tweets.map((t, i) => ({
      'ردیف': i + 1,
      'متن': t.text,
      'کاربر': t.author.username,
      'تاریخ': t.createdAt,
      'لایک': t.metrics.likes,
      'بازنشر': t.metrics.retweets,
      'کامنت': t.metrics.replies,
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Results')
    XLSX.writeFile(wb, 'tweet-dashboard.xlsx')
  }

  const exportPDF = () => {
    const w = window.open('', '_blank')
    if (!w) return
    w.document.write(
      '<html dir="rtl"><head><meta charset="utf-8"><title>گزارش</title><style>' +
      'body{font-family:Tahoma,sans-serif;padding:24px;color:#111}' +
      'h1{font-size:18px}table{width:100%;border-collapse:collapse;font-size:12px;margin-top:16px}' +
      'th,td{border:1px solid #ccc;padding:6px 8px;text-align:right}th{background:#f1f5f9}' +
      '</style></head><body>' +
      '<h1>𝕏 گزارش داشبورد تحلیل توییتر — سرچ: ' + esc(q) + '</h1>' +
      '<p>تاریخ گزارش: ' + new Date().toLocaleString('fa-IR') + ' — منبع: ' + esc(provider) + '</p>' +
      '<table><thead><tr><th>متن</th><th>کاربر</th><th>لایک</th><th>بازنشر</th><th>کامنت</th></tr></thead><tbody>' +
      tweets
        .map(
          t =>
            '<tr><td>' + esc(t.text) + '</td><td>@' + esc(t.author.username) + '</td><td>' +
            t.metrics.likes + '</td><td>' + t.metrics.retweets + '</td><td>' + t.metrics.replies + '</td></tr>'
        )
        .join('') +
      '</tbody></table></body></html>'
    )
    w.document.close()
    w.focus()
    w.print()
  }

  return (
    <main className="container">
      <h1 className="app-title">
        <svg viewBox="0 0 24 24" className="x-logo" aria-label="X">
          <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
        </svg>
        داشبورد تحلیل توییتر
      </h1>

      <div className="search-row">
        <select className="search-btn" value={source} onChange={e => setSource(e.target.value)}>
          <option value="auto">🟢 واقعی (خودکار)</option>
          <option value="hn">🟠 Hacker News</option>
          <option value="github">⚪ GitHub</option>
          <option value="mock">🟡 تستی</option>
        </select>
        <select className="search-btn" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="new">🕒 جدیدترین (آنلاین)</option>
          <option value="hot">🔥 داغ‌ترین</option>
        </select>
        <input
          className="search-input"
          value={q}
          onChange={e => setQ(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && runSearch(q, source)}
          placeholder="چند کلیدواژه با کاما یا #هشتگ — مثل: bitcoin, ai"
        />
        <button className="search-btn" onClick={() => runSearch(q, source)} disabled={loading}>
          {loading ? '...' : 'جستجو'}
        </button>
      </div>

      <div className="filters-row">
        <span className="filters-label">📅 بازه شمسی:</span>
        <DatePicker
          calendar={persian}
          locale={persian_fa}
          format="YYYY/MM/DD"
          inputClass="date-input"
          placeholder="از تاریخ"
          value={from}
          onChange={setFrom}
        />
        <span className="filters-label">تا</span>
        <DatePicker
          calendar={persian}
          locale={persian_fa}
          format="YYYY/MM/DD"
          inputClass="date-input"
          placeholder="تا تاریخ"
          value={to}
          onChange={setTo}
        />
        <button className={'live-btn' + (live ? ' on' : '')} onClick={() => setLive(!live)}>
          {live ? '🔴 زنده — هر ۶۰ ثانیه' : '⚪ حالت زنده'}
        </button>
        <span style={{ flex: 1 }} />
        {tweets.length > 0 && (
          <>
            <button className="export-btn export-excel" onClick={exportExcel}>📥 خروجی اکسل</button>
            <button className="export-btn export-pdf" onClick={exportPDF}>📄 خروجی PDF</button>
          </>
        )}
      </div>

      {searched && tweets.length === 0 && !loading && (
        <div className="meta">نتیجه‌ای پیدا نشد 😕</div>
      )}

      {tweets.length > 0 && (
        <>
          <div className="meta">
            منبع داده: <b>{provider}</b> — تعداد نتایج: <b>{tweets.length}</b>
          </div>

          <div className="stats-grid">
            <div className="stat-card c-sky"><div className="label">تعداد پست</div><div className="value">{tweets.length.toLocaleString('fa-IR')}</div></div>
            <div className="stat-card c-pink"><div className="label">مجموع لایک</div><div className="value">{totalLikes.toLocaleString('fa-IR')}</div></div>
            <div className="stat-card c-green"><div className="label">مجموع بازنشر</div><div className="value">{totalRT.toLocaleString('fa-IR')}</div></div>
            <div className="stat-card c-amber"><div className="label">مجموع کامنت</div><div className="value">{totalReplies.toLocaleString('fa-IR')}</div></div>
          </div>

          <div className="charts-grid">
            <div className="chart-box">
              <h3>📈 روند تعامل در زمان</h3>
              <div dir="ltr">
                <ResponsiveContainer width="100%" height={240}>
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="gLikes" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#f472b6" stopOpacity={0.5} />
                        <stop offset="100%" stopColor="#f472b6" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gReplies" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#fbbf24" stopOpacity={0.5} />
                        <stop offset="100%" stopColor="#fbbf24" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#334155" />
                    <XAxis dataKey="time" stroke="#94a3b8" fontSize={10} />
                    <YAxis stroke="#94a3b8" />
                    <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155' }} />
                    <Area type="monotone" dataKey="likes" name="لایک" stroke="#f472b6" strokeWidth={2} fill="url(#gLikes)" />
                    <Area type="monotone" dataKey="replies" name="کامنت" stroke="#fbbf24" strokeWidth={2} fill="url(#gReplies)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="chart-box">
              <h3>🍩 سهم تعامل</h3>
              <div dir="ltr">
                <ResponsiveContainer width="100%" height={240}>
                  <PieChart>
                    <Pie data={pieData.length ? pieData : [{ name: 'بدون داده', value: 1 }]} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={4}>
                      {(pieData.length ? pieData : [{ name: 'بدون داده', value: 1 }]).map((p, i) => (
                        <Cell key={i} fill={pieColors[i] ?? '#64748b'} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155' }} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="chart-box">
              <h3>🏆 مقایسه ۱۰ پست برتر</h3>
              <div dir="ltr">
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={barData}>
                    <defs>
                      <linearGradient id="bLikes" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#f472b6" stopOpacity={1} />
                        <stop offset="100%" stopColor="#be185d" stopOpacity={0.9} />
                      </linearGradient>
                      <linearGradient id="bReplies" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#fbbf24" stopOpacity={1} />
                        <stop offset="100%" stopColor="#b45309" stopOpacity={0.9} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#334155" />
                    <XAxis dataKey="name" stroke="#94a3b8" />
                    <YAxis stroke="#94a3b8" />
                    <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155' }} cursor={{ fill: '#24344d' }} />
                    <Bar dataKey="likes" name="لایک" fill="url(#bLikes)" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="replies" name="کامنت" fill="url(#bReplies)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {compare.length > 1 && (
            <>
              <div className="table-box" style={{ marginTop: 20 }}>
                <h3>📊 مقایسه کلیدواژه‌ها</h3>
                <div dir="ltr" style={{ padding: '8px 16px' }}>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={compareData}>
                      <CartesianGrid stroke="#334155" />
                      <XAxis dataKey="name" stroke="#94a3b8" />
                      <YAxis stroke="#94a3b8" />
                      <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155' }} cursor={{ fill: '#24344d' }} />
                      <Legend />
                      <Bar dataKey="posts" name="تعداد پست" fill="#38bdf8" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="likes" name="مجموع لایک" fill="#f472b6" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="replies" name="مجموع کامنت" fill="#fbbf24" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>کلیدواژه</th>
                        <th>تعداد پست</th>
                        <th>مجموع لایک</th>
                        <th>مجموع کامنت</th>
                        <th>میانگین تعامل هر پست</th>
                      </tr>
                    </thead>
                    <tbody>
                      {compareData.map(c => (
                        <tr key={c.name}>
                          <td className="user">{c.name}</td>
                          <td className="num">{c.posts.toLocaleString('fa-IR')}</td>
                          <td className="num likes">{c.likes.toLocaleString('fa-IR')}</td>
                          <td className="num reps">{c.replies.toLocaleString('fa-IR')}</td>
                          <td className="num">{c.avg.toLocaleString('fa-IR')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="charts-grid" style={{ marginTop: 12 }}>
                {compare.map(c => (
                  <div key={c.term} className="table-box">
                    <h3>🔖 برترین‌های «{c.term}»</h3>
                    {[...c.tweets].sort((a, b) => eng(b) - eng(a)).slice(0, 3).map((t, i) => (
                      <div key={t.id} className="top-item">
                        <div className="top-rank">{(i + 1).toLocaleString('fa-IR')}</div>
                        <div className="top-body">
                          <div className="top-text">{t.text}</div>
                          <div className="top-meta">
                            @{t.author.username} — ❤️ {t.metrics.likes.toLocaleString('fa-IR')} · 💬 {t.metrics.replies.toLocaleString('fa-IR')}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="table-box" style={{ marginTop: 20 }}>
            <h3>📋 لیست پست‌ها</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'right' }}>متن</th>
                    <th>کاربر</th>
                    <th>تاریخ</th>
                    <th>❤️</th>
                    <th>🔁</th>
                    <th>💬</th>
                  </tr>
                </thead>
                <tbody>
                  {tweets.map(t => (
                    <tr key={t.id}>
                      <td className="tweet-text">{t.text}</td>
                      <td className="user">@{t.author.username}</td>
                      <td className="num">{format(new Date(t.createdAt), 'd MMM HH:mm', { locale: faIR })}</td>
                      <td className="num likes">{t.metrics.likes}</td>
                      <td className="num rts">{t.metrics.retweets}</td>
                      <td className="num reps">{t.metrics.replies}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="table-box" style={{ marginTop: 20 }}>
            <h3>🏆 ۱۰ پست برتر این سرچ</h3>
            {topTweets.map((t, i) => (
              <div key={t.id} className="top-item">
                <div className="top-rank">{(i + 1).toLocaleString('fa-IR')}</div>
                <div className="top-body">
                  <div className="top-text">{t.text}</div>
                  <div className="top-meta">
                    @{t.author.username} — ❤️ {t.metrics.likes.toLocaleString('fa-IR')} · 🔁 {t.metrics.retweets.toLocaleString('fa-IR')} · 💬 {t.metrics.replies.toLocaleString('fa-IR')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </main>
  )
}
