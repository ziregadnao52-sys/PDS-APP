import { NextRequest, NextResponse } from 'next/server'

function safeEndpoint(value: unknown): URL | null {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password) return null
    const host = url.hostname.toLowerCase()
    if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal') ||
        host === '127.0.0.1' || host === '::1' || /^10\./.test(host) ||
        /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host)) return null
    return url
  } catch { return null }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : ''
    const endpoint = safeEndpoint(body.endpoint)
    if (!apiKey || apiKey.length > 4096 || !endpoint) {
      return NextResponse.json({ ok: false, message: 'Enter a valid API key and HTTPS API endpoint.' }, { status: 400 })
    }
    const modelsUrl = new URL(endpoint.toString())
    modelsUrl.pathname = modelsUrl.pathname.replace(/\/$/, '') + '/v1/models'
    modelsUrl.search = ''
    const response = await fetch(modelsUrl, {
      method: 'GET',
      headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
    })
    if (!response.ok) {
      return NextResponse.json({ ok: false, message: `Provider responded with HTTP ${response.status}. Check the key and endpoint; this provider may not expose a compatible models endpoint.` }, { status: 200 })
    }
    const data = await response.json().catch(() => ({}))
    const models = Array.isArray(data?.data) ? data.data.map((m: any) => m?.id).filter((x: unknown) => typeof x === 'string').slice(0, 100) : []
    return NextResponse.json({ ok: true, message: 'Connection successful.', models })
  } catch {
    return NextResponse.json({ ok: false, message: 'Could not reach this provider. Check the HTTPS endpoint and try again.' }, { status: 200 })
  }
}
