import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type CatalogItem = {
  id: string
  title: string
  videoUrl: string
  embedUrl: string
  sourceUrl: string
  genre: string
  kind: 'Short Drama' | 'Movie' | 'Series' | 'Other'
  duration: string
  views: string
  description: string
  poster: string
  source: 'sample'
  episode: string
  platform: 'YouTube' | 'Dailymotion'
}

function classify(query: string): CatalogItem['kind'] {
  const q = query.toLowerCase()
  if (/series|episode|season|drama series/.test(q)) return 'Series'
  if (/short drama|short film|short movie|mini drama/.test(q)) return 'Short Drama'
  if (/full movie|feature film|movie/.test(q)) return 'Movie'
  return 'Other'
}

function durationLabel(iso?: string) {
  if (!iso) return 'Video'
  const m = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/)
  if (!m) return 'Video'
  const h = Number(m[1] || 0), min = Number(m[2] || 0), sec = Number(m[3] || 0)
  return h ? `${h}:${String(min).padStart(2,'0')}:${String(sec).padStart(2,'0')}` : `${min}:${String(sec).padStart(2,'0')}`
}

async function youtubeSearch(q: string, pageToken: string) {
  const key = process.env.YOUTUBE_DATA_API_KEY
  if (!key) return { items: [] as CatalogItem[], nextPageToken: '' }
  const params = new URLSearchParams({
    part: 'snippet', type: 'video', q, maxResults: '50', regionCode: 'PH',
    relevanceLanguage: 'en', safeSearch: 'strict', videoEmbeddable: 'true',
    videoSyndicated: 'true', key
  })
  if (pageToken) params.set('pageToken', pageToken)
  const search = await fetch(`https://youtube.googleapis.com/youtube/v3/search?${params}`, {
    cache: 'no-store', signal: AbortSignal.timeout(12000)
  })
  if (!search.ok) throw new Error(`YouTube API returned HTTP ${search.status}`)
  const data = await search.json()
  const ids = (data.items || []).map((x: any) => x.id?.videoId).filter(Boolean)
  if (!ids.length) return { items: [] as CatalogItem[], nextPageToken: data.nextPageToken || '' }
  const detailParams = new URLSearchParams({ part: 'snippet,contentDetails,status', id: ids.join(','), key })
  const details = await fetch(`https://youtube.googleapis.com/youtube/v3/videos?${detailParams}`, {
    cache: 'no-store', signal: AbortSignal.timeout(12000)
  })
  if (!details.ok) throw new Error(`YouTube video verification returned HTTP ${details.status}`)
  const detailData = await details.json()
  const items: CatalogItem[] = (detailData.items || [])
    .filter((v: any) => v.status?.privacyStatus === 'public' && v.status?.embeddable === true)
    .map((v: any) => ({
      id: `youtube-${v.id}`, title: v.snippet?.title || 'Untitled video', videoUrl: '',
      embedUrl: `https://www.youtube-nocookie.com/embed/${v.id}`,
      sourceUrl: `https://www.youtube.com/watch?v=${v.id}`, genre: v.snippet?.categoryId || 'Video',
      kind: classify(q), duration: durationLabel(v.contentDetails?.duration), views: 'YouTube',
      description: v.snippet?.description || '', poster: v.snippet?.thumbnails?.high?.url || v.snippet?.thumbnails?.default?.url || '',
      source: 'sample', episode: 'YOUTUBE · OFFICIAL EMBED', platform: 'YouTube'
    }))
  return { items, nextPageToken: data.nextPageToken || '' }
}

async function dailymotionSearch(q: string, page: number) {
  const apiKey = process.env.DAILYMOTION_API_KEY
  if (!apiKey) return { items: [] as CatalogItem[], nextPage: 0 }
  const params = new URLSearchParams({
    search: q, limit: '50', page: String(page),
    fields: 'id,title,description,thumbnail_720_url,duration,url,embed_url,allow_embed,owner.screenname'
  })
  params.set('apikey', apiKey)
  const response = await fetch(`https://api.dailymotion.com/videos?${params}`, {
    cache: 'no-store', signal: AbortSignal.timeout(12000)
  })
  if (!response.ok) throw new Error(`Dailymotion API returned HTTP ${response.status}`)
  const data = await response.json()
  const items: CatalogItem[] = (data.list || [])
    .filter((v: any) => v.id && v.embed_url && v.allow_embed !== false)
    .map((v: any) => ({
      id: `dailymotion-${v.id}`, title: v.title || 'Untitled video', videoUrl: '',
      embedUrl: v.embed_url, sourceUrl: v.url || `https://www.dailymotion.com/video/${v.id}`,
      genre: 'Video', kind: classify(q), duration: v.duration ? durationLabel(`PT${Math.floor(v.duration/3600)}H${Math.floor((v.duration%3600)/60)}M${v.duration%60}S`) : 'Video',
      views: 'Dailymotion', description: v.description || '',
      poster: v.thumbnail_720_url || '', source: 'sample', episode: `DAILYMOTION · ${v['owner.screenname'] || 'OFFICIAL PLAYER'}`, platform: 'Dailymotion'
    }))
  return { items, nextPage: data.has_more ? page + 1 : 0 }
}

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get('q') || '').trim().slice(0, 120)
  const pageToken = (request.nextUrl.searchParams.get('pageToken') || '').slice(0, 500)
  const dmPage = Math.max(1, Number(request.nextUrl.searchParams.get('dmPage') || 1))
  if (q.length < 2) return NextResponse.json({ items: [], nextPageToken: '', nextDmPage: 0 })
  const [yt, dm] = await Promise.allSettled([youtubeSearch(q, pageToken), dailymotionSearch(q, dmPage)])
  const items = [
    ...(yt.status === 'fulfilled' ? yt.value.items : []),
    ...(dm.status === 'fulfilled' ? dm.value.items : [])
  ]
  const unique = Array.from(new Map(items.map(v => [v.id, v])).values())
  const errors = [yt, dm].filter(x => x.status === 'rejected').length
  const configured = Boolean(process.env.YOUTUBE_DATA_API_KEY || process.env.DAILYMOTION_API_KEY)
  return NextResponse.json({
    items: unique,
    nextPageToken: yt.status === 'fulfilled' ? yt.value.nextPageToken : '',
    nextDmPage: dm.status === 'fulfilled' ? dm.value.nextPage : 0,
    configured,
    message: !configured ? 'Add YOUTUBE_DATA_API_KEY and/or DAILYMOTION_API_KEY in Vercel Environment Variables to enable catalog search.' : errors ? 'One video source could not be reached. Results from available sources are shown.' : ''
  }, { headers: { 'Cache-Control': 'no-store' } })
}
