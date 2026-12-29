import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Result = {
  id: string
  title: string
  videoUrl: string
  embedUrl?: string
  sourceUrl?: string
  genre: string
  kind: 'Short Drama' | 'Movie' | 'Series' | 'AI Story' | 'Other'
  duration: string
  views: string
  createdAt?: string
  description: string
  poster: string
  source: 'sample'
  episode?: string
}

const DEFAULT_PEERTUBE_INSTANCE = 'https://peertube.tv'
const VIDEO_EXT = /\.(mp4|webm|ogv|ogg)$/i
const VIDEO_PRIORITY = ['.mp4', '.webm', '.ogv', '.ogg']

function isRestricted(value: unknown): boolean {
  if (value === true || value === 1) return true
  if (typeof value === 'string') return ['true', '1', 'yes', 'private', 'restricted'].includes(value.trim().toLowerCase())
  return false
}

function hasRestrictedArchiveAccess(metadata: any): boolean {
  const item = metadata?.metadata || {}
  const restricted = item['access-restricted-item'] ?? item.access_restricted_item
  return isRestricted(item.private) || isRestricted(item.access) || isRestricted(restricted)
}

function formatDuration(value: unknown): string {
  const seconds = Number(value)
  if (!Number.isFinite(seconds) || seconds <= 0) return 'Archive video'
  const total = Math.floor(seconds)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

function cleanText(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() || fallback
  if (Array.isArray(value)) return cleanText(value[0], fallback)
  return fallback
}

function safeHttpUrl(value: unknown): string {
  if (typeof value !== 'string') return ''
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : ''
  } catch { return '' }
}

async function searchArchive(query: string): Promise<Result[]> {
  const archiveTerm = query.replace(/["\\\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)
  const params = new URLSearchParams({
    q: `mediatype:movies AND (title:"${archiveTerm}" OR description:"${archiveTerm}")`,
    'fl[]': 'identifier,title,description,creator,year',
    rows: '10',
    page: '1',
    output: 'json',
    sort: 'downloads desc',
  })
  const response = await fetch(`https://archive.org/advancedsearch.php?${params}`, { next: { revalidate: 300 } })
  if (!response.ok) throw new Error('Internet Archive search is temporarily unavailable.')
  const payload = await response.json()
  const docs = Array.isArray(payload?.response?.docs) ? payload.response.docs : []
  const records = await Promise.all(docs.slice(0, 10).map(async (doc: any): Promise<Result | null> => {
    const identifier = cleanText(doc.identifier)
    if (!identifier) return null
    try {
      const metaResponse = await fetch(`https://archive.org/metadata/${encodeURIComponent(identifier)}`, { next: { revalidate: 900 } })
      if (!metaResponse.ok) return null
      const metadata = await metaResponse.json()
      if (hasRestrictedArchiveAccess(metadata)) return null
      const files = Array.isArray(metadata?.files) ? metadata.files : []
      const playableFiles = files.filter((item: any) => {
        const name = cleanText(item?.name)
        return VIDEO_EXT.test(name)
          && !isRestricted(item?.private)
          && !isRestricted(item?.access)
          && Number(item?.size || 0) > 0
      })
      const file = playableFiles.sort((a: any, b: any) => {
        const aExt = VIDEO_PRIORITY.findIndex(ext => cleanText(a?.name).toLowerCase().endsWith(ext))
        const bExt = VIDEO_PRIORITY.findIndex(ext => cleanText(b?.name).toLowerCase().endsWith(ext))
        return aExt - bExt
      })[0]
      if (!file?.name) return null
      const videoUrl = `https://archive.org/download/${encodeURIComponent(identifier)}/${cleanText(file.name).split('/').map(encodeURIComponent).join('/')}`
      return {
        id: `archive-${identifier}`,
        title: cleanText(doc.title, identifier),
        videoUrl,
        sourceUrl: `https://archive.org/details/${encodeURIComponent(identifier)}`,
        genre: 'Archive',
        kind: 'Movie',
        duration: formatDuration(file.length),
        views: 'Internet Archive',
        createdAt: doc.year ? `${doc.year}-01-01T00:00:00.000Z` : undefined,
        description: cleanText(doc.description, 'Publicly listed Internet Archive video. Check the item page for rights and reuse terms.'),
        poster: `https://archive.org/services/img/${encodeURIComponent(identifier)}`,
        source: 'sample',
        episode: `INTERNET ARCHIVE · ${cleanText(doc.creator, 'PUBLIC COLLECTION')}`,
      }
    } catch { return null }
  }))
  return records.filter((item): item is Result => item !== null)
}

async function searchPeerTube(query: string, instanceInput: string): Promise<Result[]> {
  let instance = DEFAULT_PEERTUBE_INSTANCE
  try {
    const parsed = new URL(instanceInput || DEFAULT_PEERTUBE_INSTANCE)
    if (parsed.protocol === 'https:') instance = parsed.origin
  } catch { /* Keep the public default instance. */ }
  const params = new URLSearchParams({ search: query, count: '12', sort: '-publishedAt', nsfw: 'false' })
  const response = await fetch(`${instance}/api/v1/videos?${params}`, {
    headers: { Accept: 'application/json' },
    next: { revalidate: 300 },
  })
  if (!response.ok) throw new Error('PeerTube public instance is temporarily unavailable.')
  const payload = await response.json()
  const videos = Array.isArray(payload?.data) ? payload.data : []
  return videos.map((video: any): Result | null => {
    const uuid = cleanText(video.uuid)
    if (!uuid) return null
    // Only include explicitly public PeerTube entries when privacy metadata is present.
    const privacyId = Number(video?.privacy?.id ?? video?.privacy)
    if (Number.isFinite(privacyId) && privacyId > 0 && privacyId !== 1) return null
    if (isRestricted(video?.isPrivate) || isRestricted(video?.isUnlisted)) return null
    const embedUrl = safeHttpUrl(video.embedUrl) || `${instance}/videos/embed/${encodeURIComponent(uuid)}`
    const sourceUrl = safeHttpUrl(video.url) || `${instance}/w/${encodeURIComponent(video.shortUUID || uuid)}`
    return {
      id: `peertube-${uuid}`,
      title: cleanText(video.name, 'PeerTube video'),
      videoUrl: '',
      embedUrl,
      sourceUrl,
      genre: 'PeerTube',
      kind: 'Movie',
      duration: Number.isFinite(video.duration) ? `${Math.floor(video.duration / 60)}:${String(video.duration % 60).padStart(2, '0')}` : 'PeerTube video',
      views: 'PeerTube',
      createdAt: cleanText(video.publishedAt) || undefined,
      description: cleanText(video.description, 'Public video hosted on PeerTube.'),
      poster: safeHttpUrl(video.thumbnailPath) || (typeof video.thumbnailPath === 'string' ? safeHttpUrl(new URL(video.thumbnailPath, instance).toString()) : ''),
      source: 'sample',
      episode: `PEERTUBE · ${cleanText(video.channel?.displayName || video.channel?.name || video.account?.displayName || video.account?.name, 'PUBLIC CREATOR')}`,
    }
  }).filter((item: Result | null): item is Result => item !== null)
}

export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get('q') || 'animation').trim().slice(0, 120)
  const instance = request.nextUrl.searchParams.get('instance') || ''
  if (query.length < 2) return NextResponse.json({ results: [], providers: { archive: 'idle', peertube: 'idle' } })
  const [archive, peertube] = await Promise.allSettled([
    searchArchive(query),
    searchPeerTube(query, instance),
  ])
  const results = [
    ...(archive.status === 'fulfilled' ? archive.value : []),
    ...(peertube.status === 'fulfilled' ? peertube.value : []),
  ]
  const providers = {
    archive: archive.status === 'fulfilled' ? 'ready' : 'unavailable',
    peertube: peertube.status === 'fulfilled' ? 'ready' : 'unavailable',
  }
  return NextResponse.json({ results, providers }, { headers: { 'Cache-Control': 'no-store' } })
}
