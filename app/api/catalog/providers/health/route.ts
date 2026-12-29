import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type CheckResult = {
  id: 'archive' | 'peertube'
  name: string
  status: 'connected' | 'unavailable'
  latencyMs: number | null
  message: string
}

async function checkProvider(
  id: CheckResult['id'],
  name: string,
  url: string,
  validate: (payload: any) => boolean,
): Promise<CheckResult> {
  const started = Date.now()
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) {
      return { id, name, status: 'unavailable', latencyMs: Date.now() - started, message: `Provider returned HTTP ${response.status}.` }
    }
    const payload = await response.json()
    if (!validate(payload)) {
      return { id, name, status: 'unavailable', latencyMs: Date.now() - started, message: 'Provider response format was not recognized.' }
    }
    return { id, name, status: 'connected', latencyMs: Date.now() - started, message: 'Live API responded successfully.' }
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
    return {
      id,
      name,
      status: 'unavailable',
      latencyMs: Date.now() - started,
      message: timedOut ? 'Connection timed out after 8 seconds.' : 'Could not reach the provider API.',
    }
  }
}

export async function GET(request: NextRequest) {
  const requestedInstance = request.nextUrl.searchParams.get('instance') || 'https://peertube.tv'
  let instance = 'https://peertube.tv'
  try {
    const parsed = new URL(requestedInstance)
    const hostname = parsed.hostname.toLowerCase()
    const isIpAddress = /^\\d{1,3}(?:\\.\\d{1,3}){3}$/.test(hostname) || hostname.includes(':')
    const isLocalHost = hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local') || hostname === '0.0.0.0'
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || isIpAddress || isLocalHost) {
      return NextResponse.json({ error: 'PeerTube instance must be a public HTTPS hostname.' }, { status: 400 })
    }
    instance = parsed.origin
  } catch {
    return NextResponse.json({ error: 'PeerTube instance must be a valid HTTPS URL.' }, { status: 400 })
  }

  const archiveUrl = 'https://archive.org/advancedsearch.php?q=mediatype%3Amovies&rows=1&page=1&output=json'
  const peertubeUrl = `${instance}/api/v1/videos?count=1&nsfw=false`
  const [archive, peertube] = await Promise.all([
    checkProvider('archive', 'Internet Archive', archiveUrl, payload => Array.isArray(payload?.response?.docs)),
    checkProvider('peertube', 'PeerTube', peertubeUrl, payload => Array.isArray(payload?.data)),
  ])

  return NextResponse.json(
    { checkedAt: new Date().toISOString(), providers: [archive, peertube] },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } },
  )
}
