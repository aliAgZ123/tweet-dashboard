import { NextResponse } from 'next/server'

type Tweet = {
  id: string
  text: string
  createdAt: string
  author: { username: string; name: string }
  metrics: { likes: number; retweets: number; replies: number; quotes: number }
}

function mockTweets(q: string): Tweet[] {
  return Array.from({ length: 60 }, (_, i) => ({
    id: 'mock-' + i,
    text: 'پست نمونه ' + (i + 1) + ' درباره «' + q + '» 🚀',
    createdAt: new Date(Date.now() - i * 36e5 * 2).toISOString(),
    author: { username: 'user_' + i, name: 'کاربر نمونه ' + (i + 1) },
    metrics: {
      likes: (i * 37 + 10) % 150,
      retweets: (i * 13 + 5) % 50,
      replies: (i * 7 + 2) % 20,
      quotes: (i * 3) % 10,
    },
  }))
}

function finish(list: Tweet[], sort: string): Tweet[] {
  const seen = new Set<string>()
  const uniq = list.filter(t => (seen.has(t.id) ? false : (seen.add(t.id), true)))
  uniq.sort((a, b) =>
    sort === 'new'
      ? b.createdAt.localeCompare(a.createdAt)
      : b.metrics.likes - a.metrics.likes
  )
  return uniq.slice(0, 300)
}

async function hnSearch(terms: string[], from?: string, to?: string, sort = 'hot'): Promise<Tweet[]> {
  const endpoint = sort === 'new' ? 'search_by_date' : 'search'
  const all: Tweet[] = []
  for (const raw of terms) {
    const term = raw.replace(/^#/, '')
    const filters: string[] = []
    if (from) filters.push('created_at_i>=' + Math.floor(new Date(from + 'T00:00:00Z').getTime() / 1000))
    if (to) filters.push('created_at_i<=' + Math.floor(new Date(to + 'T23:59:59Z').getTime() / 1000))

    const urls = [0, 1, 2].map(p => {
      let u =
        'https://hn.algolia.com/api/v1/' + endpoint +
        '?query=' + encodeURIComponent(term) + '&tags=story&hitsPerPage=100&page=' + p
      if (filters.length) u += '&numericFilters=' + encodeURIComponent(filters.join(','))
      return u
    })

    const ress = await Promise.all(urls.map(u => fetch(u, { cache: 'no-store' }).catch(() => null)))
    for (const r of ress) {
      if (!r || !r.ok) continue
      const d = await r.json()
      if (Array.isArray(d.hits)) {
        all.push(
          ...d.hits.map((h: any) => ({
            id: h.objectID,
            text: h.title ?? '',
            createdAt: h.created_at,
            author: { username: h.author ?? 'unknown', name: h.author ?? 'unknown' },
            metrics: { likes: h.points ?? 0, retweets: 0, replies: h.num_comments ?? 0, quotes: 0 },
          }))
        )
      }
    }
  }
  if (!all.length) throw new Error('hn empty')
  return finish(all, sort)
}

async function ghSearch(terms: string[], from?: string, to?: string, sort = 'hot'): Promise<Tweet[]> {
  const parts = terms.map(t => (t.startsWith('#') ? 'topic:' + t.slice(1) : t))
  let q = parts.join(' OR ')
  if (from && to) q += ' created:' + from + '..' + to
  else if (from) q += ' created:>=' + from
  else if (to) q += ' created:<=' + to

  const gsort = sort === 'new' ? 'created' : 'stars'
  const urls = [1, 2, 3].map(
    p =>
      'https://api.github.com/search/repositories?q=' + encodeURIComponent(q) +
      '&per_page=100&page=' + p + '&sort=' + gsort + (sort === 'new' ? '&order=desc' : '')
  )

  const ress = await Promise.all(
    urls.map(u =>
      fetch(u, {
        cache: 'no-store',
        headers: { 'User-Agent': 'tweet-dashboard', Accept: 'application/vnd.github+json' },
      }).catch(() => null)
    )
  )
  const all: Tweet[] = []
  for (const r of ress) {
    if (!r || !r.ok) continue
    const d = await r.json()
    if (Array.isArray(d.items)) {
      all.push(
        ...d.items.map((it: any) => ({
          id: String(it.id),
          text: (it.full_name ?? '') + (it.description ? ' — ' + it.description : ''),
          createdAt: it.created_at,
          author: { username: it.owner?.login ?? 'unknown', name: it.owner?.login ?? 'unknown' },
          metrics: {
            likes: it.stargazers_count ?? 0,
            retweets: it.forks_count ?? 0,
            replies: it.open_issues_count ?? 0,
            quotes: 0,
          },
        }))
      )
    }
  }
  if (!all.length) throw new Error('gh empty')
  return finish(all, sort)
}

export async function GET(req: Request) {
  const url = new URL(req.url)
  const q = url.searchParams.get('q')?.trim() ?? ''
  const source = url.searchParams.get('source') ?? 'auto'
  const sort = url.searchParams.get('sort') ?? 'hot'
  const from = url.searchParams.get('from') || undefined
  const to = url.searchParams.get('to') || undefined

  const terms = q.split(/[,،]/).map(s => s.trim()).filter(Boolean).slice(0, 4)
  if (!terms.length) return NextResponse.json({ error: 'q required' }, { status: 400 })

  const chain =
    source === 'mock' ? ['mock'] :
    source === 'hn' ? ['hn', 'github', 'mock'] :
    source === 'github' ? ['github', 'hn', 'mock'] :
    ['hn', 'github', 'mock']

  for (const s of chain) {
    try {
      if (s === 'mock')
        return NextResponse.json({ provider: 'داده تستی', q, tweets: mockTweets(q) })
      if (s === 'hn')
        return NextResponse.json({ provider: 'Hacker News (واقعی)', q, tweets: await hnSearch(terms, from, to, sort) })
      if (s === 'github')
        return NextResponse.json({ provider: 'GitHub (واقعی)', q, tweets: await ghSearch(terms, from, to, sort) })
    } catch {}
  }
  return NextResponse.json({ error: 'هیچ منبعی در دسترس نیست' }, { status: 502 })
}
