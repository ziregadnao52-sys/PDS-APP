import { NextRequest, NextResponse } from 'next/server'

function isAllowedPrompt(prompt: string): boolean {
  const text = prompt.toLowerCase()
  const disallowed = ['pornographic', 'explicit sexual', 'sexualized minor', 'graphic gore', 'dismemberment', 'mutilation']
  return !disallowed.some(term => text.includes(term))
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const prompt = body.prompt
    const aspectRatio = body.aspectRatio || '16:9'
    const duration = Number.isInteger(body.duration) ? body.duration : 5
    const providerId = body.provider?.providerId
    const apiKey = typeof body.provider?.apiKey === 'string' ? body.provider.apiKey.trim() : ''
    if (!['runway', 'luma', 'fal', 'replicate'].includes(providerId) || !apiKey || apiKey.length > 4096) return NextResponse.json({ error: 'Provider required', message: 'Pumili at i-activate muna ang supported provider sa Provider Settings.' }, { status: 400 })
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 10000) return NextResponse.json({ error: 'Invalid prompt', message: 'Enter a story prompt of up to 10,000 characters.' }, { status: 400 })
    if (!isAllowedPrompt(prompt)) return NextResponse.json({ error: 'Content not supported', message: 'Please revise the prompt to keep generated content age-appropriate and non-graphic.' }, { status: 400 })
    if (!['16:9','9:16','1:1'].includes(aspectRatio)) return NextResponse.json({ error: 'Invalid aspect ratio' }, { status: 400 })
    if (!Number.isInteger(duration) || duration < 5 || duration > 10) return NextResponse.json({ error: 'Invalid duration', message: 'The current built-in adapters support 5- or 10-second clips only. Set duration to 5 or 10 seconds.' }, { status: 400 })

    if (providerId === 'replicate') {
      const response = await fetch('https://api.replicate.com/v1/models/bytedance/seedance-2.6/predictions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', Accept: 'application/json', Prefer: 'wait=1' },
        body: JSON.stringify({ input: { prompt, duration, resolution: '720p', aspect_ratio: aspectRatio, generate_audio: true, output_format: 'mp4' } }),
        cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(30000)
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) return NextResponse.json({ error: 'Provider error', message: result?.detail || result?.error || `Replicate returned HTTP ${response.status}.` }, { status: response.status })
      if (!result.id) return NextResponse.json({ error: 'Unsupported response', message: 'Replicate accepted no task ID.' }, { status: 502 })
      return NextResponse.json({ taskId: String(result.id), status: result.status || 'starting', message: 'Replicate Seedance task submitted.' })
    }

    let url = ''
    let headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' }
    let payload: Record<string, any> = {}
    if (providerId === 'runway') {
      url = 'https://api.dev.runwayml.com/v1/text_to_video'
      headers = { ...headers, Authorization: `Bearer ${apiKey}`, 'X-Runway-Version': '2024-11-06' }
      const ratio = aspectRatio === '9:16' ? '1080:1920' : aspectRatio === '1:1' ? '1440:1440' : '1920:1080'
      payload = { model: 'gen4.5', promptText: prompt.slice(0, 1000), ratio, duration }
    } else if (providerId === 'luma') {
      url = 'https://api.lumalabs.ai/dream-machine/v1/generations/video'
      headers = { ...headers, Authorization: `Bearer ${apiKey}` }
      payload = { model: 'ray-2', generation_type: 'video', prompt, aspect_ratio: aspectRatio, resolution: '720p', duration: duration === 10 ? '9s' : '5s' }
    } else {
      url = 'https://queue.fal.run/alibaba/wan-3.0/text-to-video'
      headers = { ...headers, Authorization: `Key ${apiKey}` }
      payload = { prompt, resolution: '720p', duration, audio: true, aspect_ratio: aspectRatio }
    }
    const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(payload), cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(30000) })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) return NextResponse.json({ error: 'Provider error', message: result?.error?.message || result?.message || result?.detail || `Provider returned HTTP ${response.status}.` }, { status: response.status >= 400 && response.status < 600 ? response.status : 502 })
    const taskId = result.id || result.task_id || result.request_id
    if (!taskId) return NextResponse.json({ error: 'Unsupported response', message: 'Provider accepted the request but did not return a task ID.' }, { status: 502 })
    return NextResponse.json({ taskId: String(taskId), status: result.status || result.state || 'queued', message: 'Video task submitted.' })
  } catch (error: any) {
    return NextResponse.json({ error: 'Generation failed', message: error?.name === 'TimeoutError' ? 'Provider request timed out.' : 'Could not submit the generation request.' }, { status: 502 })
  }
}
