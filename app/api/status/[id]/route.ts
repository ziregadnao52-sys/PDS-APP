import { NextRequest, NextResponse } from 'next/server'

function validEndpoint(value: string | null): URL | null {
  if (!value) return null
  try {
    const u = new URL(value), h = u.hostname.toLowerCase()
    if (u.protocol !== 'https:' || u.username || u.password || h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') ||
      h === '127.0.0.1' || h === '::1' || /^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h)) return null
    return u
  } catch { return null }
}

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const key = request.headers.get('x-provider-key') || ''
  const endpoint = validEndpoint(request.headers.get('x-provider-endpoint'))
  if (!key || !endpoint) return NextResponse.json({ error: 'Provider required', message: 'Please add your video generation provider API key first.' }, { status: 400 })
  if (!params.id || params.id.length > 256 || !/^[a-zA-Z0-9_-]+$/.test(params.id)) return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 })
  try {
    const url = new URL(endpoint.toString())
    url.pathname = url.pathname.replace(/\/$/, '') + '/v1/videos/' + encodeURIComponent(params.id)
    url.search = ''
    const response = await fetch(url, { headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000) })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) return NextResponse.json({ error: 'Status check failed', message: data?.message || `Provider returned HTTP ${response.status}.` }, { status: response.status })
    const status = String(data.status || data.state || 'processing').toUpperCase()
    const videoUrl = data.video_url || data.url || data.output?.[0]?.url || data.output?.[0] || data.result?.url || null
    return NextResponse.json({ taskId: params.id, status, videoUrl, failure: data.error?.message || data.failure || null })
  } catch {
    return NextResponse.json({ error: 'Status check failed', message: 'Could not check this task with the selected provider.' }, { status: 502 })
  }
}
