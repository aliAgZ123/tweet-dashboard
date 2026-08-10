import { Tweet } from './types'

export function searchMock(q: string): Tweet[] {
  return Array.from({ length: 15 }, (_, i) => ({
    id: 'mock-' + i,
    text: 'توییت نمونه ' + (i + 1) + ' درباره «' + q + '» 🚀',
    createdAt: new Date(Date.now() - i * 36e5 * 6).toISOString(),
    author: { username: 'user_' + i, name: 'کاربر نمونه ' + (i + 1) },
    metrics: {
      likes: (i * 37 + 10) % 150,
      retweets: (i * 13 + 5) % 50,
      replies: (i * 7 + 2) % 20,
      quotes: (i * 3) % 10,
    },
    source: 'mock' as const,
  }))
}
