import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const key = request.headers.get('x-provider-key') || ''
  const providerId = request.headers.get('x-provider-id') || ''
  if (!key || key.length > 4096 || !['runway', 'luma', 'fal', 'replicate'].includes(providerId)) return NextResponse.json({ error: 'Provider required', message: 'Please activate a supported provider first.' }, { status: 400 })
  if (!params.id || params.id.length > 256 || !/^[a-zA-Z0-9_-]+$/.test(params.id)) return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 })

  try {
    const headers: Record<string, string> = { Accept: 'application/json' }
    if (providerId === 'replicate') {
      headers.Authorization = `Bearer ${key}`
      const response = await fetch(`https://api.replicate.com/v1/predictions/${encodeURIComponent(params.id)}`, { headers, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000) })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) return NextResponse.json({ error: 'Status check failed', message: data?.detail || data?.error || `Replicate returned HTTP ${response.status}.` }, { status: response.status })
      const raw = String(data.status || 'starting').toLowerCase()
      const output = data.output
      const videoUrl = (Array.isArray(output) ? output.find((v: unknown) => typeof v === 'string' && /^https?:\/\//.test(v)) : typeof output === 'string' ? output : output?.video?.url || output?.url) || null
      const completed = raw === 'succeeded' || raw === 'successful'
      const failed = ['failed', 'canceled', 'cancelled'].includes(raw)
      return NextResponse.json({ taskId: params.id, status: completed && videoUrl ? 'COMPLETED' : failed || completed ? 'FAILED' : raw.toUpperCase(), videoUrl: completed ? videoUrl : null, failure: failed || (completed && !videoUrl) ? data.error || 'The provider did not return a video URL.' : null })
    }

    let url = ''
    if (providerId === 'runway') {
      url = `https://api.dev.runwayml.com/v1/tasks/${encodeURIComponent(params.id)}`
      headers.Authorization = `Bearer ${key}`; headers['X-Runway-Version'] = '2024-11-06'
    } else if (providerId === 'luma') {
      url = `https://api.lumalabs.ai/dream-machine/v1/generations/${encodeURIComponent(params.id)}`
      headers.Authorization = `Bearer ${key}`
    } else {
      const base = `https://queue.fal.run/alibaba/wan-3.0/requests/${encodeURIComponent(params.id)}`
      headers.Authorization = `Key ${key}`
      const statusResponse = await fetch(`${base}/status`, { headers, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000) })
      const statusData = await statusResponse.json().catch(() => ({}))
      if (!statusResponse.ok) return NextResponse.json({ error: 'Status check failed', message: statusData?.detail || statusData?.error || `Provider returned HTTP ${statusResponse.status}.` }, { status: statusResponse.status })
      const current = String(statusData.status || 'IN_QUEUE').toUpperCase()
      if (current !== 'COMPLETED') return NextResponse.json({ taskId: params.id, status: current, videoUrl: null, failure: null })
      const resultResponse = await fetch(base, { headers, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000) })
      const result = await resultResponse.json().catch(() => ({}))
      if (!resultResponse.ok) return NextResponse.json({ error: 'Result fetch failed', message: result?.detail || result?.error || `Provider returned HTTP ${resultResponse.status}.` }, { status: resultResponse.status })
      const videoUrl = result.video?.url || result.output?.video?.url || result.video_url || null
      const failure = result.error || result.message || null
      return NextResponse.json({ taskId: params.id, status: videoUrl ? 'COMPLETED' : 'FAILED', videoUrl, failure: videoUrl ? null : failure || 'The provider completed without returning a video URL.' })
    }

    const response = await fetch(url, { headers, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000) })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) return NextResponse.json({ error: 'Status check failed', message: data?.message || data?.detail || `Provider returned HTTP ${response.status}.` }, { status: response.status })
    const rawStatus = String(data.status || data.state || 'processing').toLowerCase()
    const normalized = ['succeeded','success','complete','completed'].includes(rawStatus) ? 'COMPLETED' : ['failed','error','canceled','cancelled'].includes(rawStatus) ? 'FAILED' : rawStatus.toUpperCase()
    const firstOutput = data.output?.[0]
    const videoUrl = (typeof firstOutput === 'string' ? firstOutput : firstOutput?.url) || data.output?.video?.url || data.video?.url || data.assets?.video || data.video_url || data.url || null
    const failure = data.failure_reason || data.failure || data.error?.message || null
    return NextResponse.json({ taskId: params.id, status: normalized === 'COMPLETED' && !videoUrl ? 'FAILED' : normalized, videoUrl, failure: videoUrl ? null : failure || (normalized === 'COMPLETED' ? 'The provider completed without returning a video URL.' : null) })
  } catch (error: any) {
    return NextResponse.json({ error: 'Status check failed', message: error?.name === 'TimeoutError' ? 'Status request timed out.' : 'Could not check this task with the selected provider.' }, { status: 502 })
  }
}
