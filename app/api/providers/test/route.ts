import { NextRequest, NextResponse } from 'next/server'

const PROVIDERS = {
  runway: { url: 'https://api.dev.runwayml.com/v1/tasks/00000000-0000-4000-8000-000000000000', auth: 'Bearer', version: true },
  luma: { url: 'https://agents.lumalabs.ai/v1/generations/00000000-0000-4000-8000-000000000000', auth: 'Bearer', version: false },
  fal: { url: 'https://queue.fal.run/alibaba/wan-3.0/requests/00000000-0000-4000-8000-000000000000/status', auth: 'Key', version: false },
} as const

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const providerId = body.providerId as keyof typeof PROVIDERS
    const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : ''
    const provider = PROVIDERS[providerId]
    if (!provider || !apiKey || apiKey.length > 4096) return NextResponse.json({ ok: false, message: 'Pumili ng supported provider at maglagay ng valid API key.' }, { status: 400 })
    const headers: Record<string, string> = { Authorization: `${provider.auth} ${apiKey}`, Accept: 'application/json' }
    if (provider.version) headers['X-Runway-Version'] = '2024-11-06'
    const response = await fetch(provider.url, { headers, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000) })
    if (response.status === 401 || response.status === 403) return NextResponse.json({ ok: false, message: 'Hindi tinanggap ang API key. I-check kung tama ang key at may API access ang account.' }, { status: 200 })
    if (response.status !== 401 && response.status !== 403 && response.status < 500) return NextResponse.json({ ok: true, message: `Connection successful: ${providerId} API key was accepted. Walang video na ginawa o siningil sa test na ito.` })
    return NextResponse.json({ ok: false, message: `Provider test returned HTTP ${response.status}. I-check ang API access o subukan ulit.` }, { status: 200 })
  } catch (error: any) {
    return NextResponse.json({ ok: false, message: error?.name === 'TimeoutError' ? 'Nag-timeout ang provider test.' : 'Hindi maabot ang provider. I-check ang internet connection at subukan ulit.' }, { status: 200 })
  }
}
