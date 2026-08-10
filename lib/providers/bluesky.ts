import { Tweet } from './types'

export async function searchBluesky(q: string): Promise<Tweet[]> {
  const url =
    'https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=' +
    encodeURIComponent(q) +
    '&limit=30'

  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) throw new Error('Bluesky error: ' + res.status)
  const data = await res.json()

  return (data.posts ?? []).map((p: any) => ({
    id: p.uri,
    text: p.record?.text ?? '',
    createdAt: p.record?.createdAt ?? p.indexedAt,
    author: {
      username: p.author?.handle ?? 'unknown',
      name: p.author?.displayName ?? p.author?.handle ?? 'unknown',
    },
    metrics: {
      likes: p.likeCount ?? 0,
      retweets: p.repostCount ?? 0,
      replies: p.replyCount ?? 0,
      quotes: p.quoteCount ?? 0,
    },
    source: 'bluesky' as const,
  }))
}
