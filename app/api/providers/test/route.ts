import { NextRequest, NextResponse } from 'next/server'

const PROVIDERS = {
  runway: { url: 'https://api.dev.runwayml.com/v1/tasks/00000000-0000-4000-8000-000000000000', auth: 'Bearer', version: true },
  luma: { url: 'https://agents.lumalabs.ai/v1/generations/00000000-0000-4000-8000-000000000000', auth: 'Bearer', version: false },
  fal: { url: 'https://queue.fal.run/alibaba/wan-3.0/requests/00000000-0000-4000-8000-000000000000/status', auth: 'Key', version: false }
} as const

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const providerId = body.providerId as keyof typeof PROVIDERS | 'replicate'
    const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : ''
    if (!apiKey || apiKey.length > 4096) return NextResponse.json({ ok: false, message: 'Maglagay ng valid API key.' }, { status: 400 })

    if (providerId === 'replicate') {
      const response = await fetch('https://api.replicate.com/v1/models/bytedance/seedance-2.6', {
        headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
        cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000)
      })
      if (response.status === 401 || response.status === 403) return NextResponse.json({ ok: false, message: 'Tinanggihan ng Replicate ang API token (401/403). I-check ang token at account access.' })
      if (response.ok) return NextResponse.json({ ok: true, message: 'Replicate API token verified. Walang video generation na ginawa o siningil.' })
      return NextResponse.json({ ok: false, message: `Replicate API test failed (HTTP ${response.status}).` })
    }

    const provider = PROVIDERS[providerId as keyof typeof PROVIDERS]
    if (!provider) return NextResponse.json({ ok: false, message: 'Hindi pa available ang connection test para sa provider na ito.' }, { status: 400 })
    const headers: Record<string, string> = { Authorization: `${provider.auth} ${apiKey}`, Accept: 'application/json' }
    if (provider.version) headers['X-Runway-Version'] = '2024-11-06'
    const response = await fetch(provider.url, { headers, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000) })
    if (response.status === 401 || response.status === 403) return NextResponse.json({ ok: false, message: 'Tinanggihan ng provider ang API key (401/403). I-check ang key at API permissions.' })
    if (response.ok) return NextResponse.json({ ok: true, message: 'Nakakonekta ang provider API. Walang video generation na ginawa o siningil sa connection test.' })
    if ([404, 400, 422].includes(response.status)) return NextResponse.json({ ok: false, inconclusive: true, message: `Naabot ang ${providerId} API, pero hindi makumpirma ang API key sa dummy task check. Walang video na ginawa.` })
    return NextResponse.json({ ok: false, message: `Hindi pumasa ang provider connection test (HTTP ${response.status}).` })
  } catch (error: any) {
    return NextResponse.json({ ok: false, message: error?.name === 'TimeoutError' ? 'Nag-timeout ang provider test.' : 'Hindi maabot ang provider test service.' }, { status: 502 })
  }
}
