export type Tweet = {
  id: string
  text: string
  createdAt: string
  author: { username: string; name: string }
  metrics: { likes: number; retweets: number; replies: number; quotes: number }
  source: 'mock' | 'bluesky'
}
