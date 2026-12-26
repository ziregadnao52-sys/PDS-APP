import { NextRequest, NextResponse } from 'next/server'

function endpointUrl(value: unknown): URL | null {
  if (typeof value !== 'string') return null
  try {
    const u = new URL(value)
    const h = u.hostname.toLowerCase()
    if (u.protocol !== 'https:' || u.username || u.password || h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') ||
      h === '127.0.0.1' || h === '::1' || /^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h)) return null
    return u
  } catch { return null }
}

function isAllowedPrompt(prompt: string): boolean {
  const text = prompt.toLowerCase()
  const disallowed = ['pornographic', 'explicit sexual', 'sexualized minor', 'graphic gore', 'dismemberment', 'mutilation']
  return !disallowed.some(term => text.includes(term))
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { prompt, aspectRatio = '16:9', duration = 5 } = body
    const apiKey = typeof body.provider?.apiKey === 'string' ? body.provider.apiKey.trim() : ''
    const model = typeof body.provider?.model === 'string' ? body.provider.model.trim() : ''
    const endpoint = endpointUrl(body.provider?.endpoint)
    if (!apiKey || !model || !endpoint) return NextResponse.json({ error: 'Provider required', message: 'Please add your video generation provider API key first.' }, { status: 400 })
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 10000) return NextResponse.json({ error: 'Invalid prompt', message: 'Enter a story prompt of up to 10,000 characters.' }, { status: 400 })
    if (!isAllowedPrompt(prompt)) return NextResponse.json({ error: 'Content not supported', message: 'Please revise the prompt to keep generated content age-appropriate and non-graphic.' }, { status: 400 })
    if (!['16:9','9:16','1:1'].includes(aspectRatio)) return NextResponse.json({ error: 'Invalid aspect ratio' }, { status: 400 })
    if (duration !== undefined && (!Number.isInteger(duration) || duration < 5 || duration > 10800)) return NextResponse.json({ error: 'Invalid duration', message: 'Duration must be optional or an integer from 5 seconds up to 10,800 seconds (3 hours). Your provider may enforce a lower limit.' }, { status: 400 })
    const url = new URL(endpoint.toString())
    url.pathname = url.pathname.replace(/\/$/, '') + '/v1/videos'
    url.search = ''
    const response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ model, prompt, duration, aspect_ratio: aspectRatio }),
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(30000),
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) return NextResponse.json({ error: 'Provider error', message: result?.error?.message || result?.message || `Provider returned HTTP ${response.status}. This provider may not support the OpenAI-compatible /v1/videos API.` }, { status: response.status >= 400 && response.status < 600 ? response.status : 502 })
    const taskId = result.id || result.task_id || result.data?.id
    if (!taskId) return NextResponse.json({ error: 'Unsupported response', message: 'Provider response did not include a task ID.' }, { status: 502 })
    return NextResponse.json({ taskId: String(taskId), status: result.status || 'queued', message: 'Video task submitted to your provider.' })
  } catch (error: any) {
    return NextResponse.json({ error: 'Generation failed', message: error?.name === 'TimeoutError' ? 'Provider request timed out.' : 'Could not submit the generation request.' }, { status: 502 })
  }
}
