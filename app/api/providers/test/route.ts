import { NextRequest, NextResponse } from 'next/server'

const PROVIDERS = {
  runway: {
    url: 'https://api.dev.runwayml.com/v1/tasks/00000000-0000-4000-8000-000000000000',
    auth: 'Bearer',
    version: true
  },
  luma: {
    url: 'https://agents.lumalabs.ai/v1/generations/00000000-0000-4000-8000-000000000000',
    auth: 'Bearer',
    version: false
  },
  fal: {
    // fal's queue status URL is scoped to owner/app, not the full model path.
    url: 'https://queue.fal.run/alibaba/wan-3.0/requests/00000000-0000-4000-8000-000000000000/status',
    auth: 'Key',
    version: false
  }
} as const

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const providerId = body.providerId as keyof typeof PROVIDERS
    const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : ''
    const provider = PROVIDERS[providerId]

    if (!provider || !apiKey || apiKey.length > 4096) {
      return NextResponse.json({ ok: false, message: 'Pumili ng supported provider at maglagay ng valid API key.' }, { status: 400 })
    }

    const headers: Record<string, string> = {
      Authorization: `${provider.auth} ${apiKey}`,
      Accept: 'application/json'
    }
    if (provider.version) headers['X-Runway-Version'] = '2024-11-06'

    const response = await fetch(provider.url, {
      headers,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(12000)
    })

    if (response.status === 401 || response.status === 403) {
      return NextResponse.json({
        ok: false,
        message: 'Tinanggihan ng provider ang API key (401/403). I-check ang key at API permissions.'
      })
    }

    if (response.ok) {
      return NextResponse.json({
        ok: true,
        message: 'Nakakonekta ang provider API. Walang video generation na ginawa o siningil sa connection test.'
      })
    }

    // A random task ID normally returns 404. That proves the API host responded,
    // but it does not prove that the supplied key is valid. Never label this success.
    if (response.status === 404 || response.status === 400 || response.status === 422) {
      return NextResponse.json({
        ok: false,
        inconclusive: true,
        message: `Naabot ang ${providerId} API, pero hindi makumpirma ang API key nang walang aktuwal na generation request. Walang video na ginawa at walang generation charge mula sa test na ito.`
      })
    }

    return NextResponse.json({
      ok: false,
      message: `Hindi pumasa ang provider connection test (HTTP ${response.status}). Subukan ulit o i-check ang API access.`
    })
  } catch (error: any) {
    return NextResponse.json({
      ok: false,
      message: error?.name === 'TimeoutError'
        ? 'Nag-timeout ang provider test.'
        : 'Hindi maabot ang provider. I-check ang internet connection at subukan ulit.'
    })
  }
}
