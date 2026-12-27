import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const key = request.headers.get('x-provider-key') || ''
  const providerId = request.headers.get('x-provider-id') || ''
  if (!key || key.length > 4096 || !['runway', 'luma', 'fal'].includes(providerId)) {
    return NextResponse.json({ error: 'Provider required', message: 'Please activate a supported provider first.' }, { status: 400 })
  }
  if (!params.id || params.id.length > 256 || !/^[a-zA-Z0-9_-]+$/.test(params.id)) {
    return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 })
  }

  try {
    const headers: Record<string, string> = { Accept: 'application/json' }
    let url = ''

    if (providerId === 'runway') {
      url = `https://api.dev.runwayml.com/v1/tasks/${encodeURIComponent(params.id)}`
      headers.Authorization = `Bearer ${key}`
      headers['X-Runway-Version'] = '2024-11-06'
    } else if (providerId === 'luma') {
      url = `https://agents.lumalabs.ai/v1/generations/${encodeURIComponent(params.id)}`
      headers.Authorization = `Bearer ${key}`
    } else {
      // fal queue status/result URLs use the owner/app path, not the full
      // model endpoint path (which includes /text-to-video).
      const base = `https://queue.fal.run/alibaba/wan-3.0/requests/${encodeURIComponent(params.id)}`
      headers.Authorization = `Key ${key}`
      const statusResponse = await fetch(`${base}/status`, {
        headers, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000)
      })
      const statusData = await statusResponse.json().catch(() => ({}))
      if (!statusResponse.ok) {
        return NextResponse.json({
          error: 'Status check failed',
          message: statusData?.detail || statusData?.error || `Provider returned HTTP ${statusResponse.status}.`
        }, { status: statusResponse.status })
      }

      const status = String(statusData.status || 'IN_QUEUE').toUpperCase()
      if (status !== 'COMPLETED') {
        return NextResponse.json({ taskId: params.id, status, videoUrl: null, failure: null })
      }

      const resultResponse = await fetch(base, {
        headers, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000)
      })
      const result = await resultResponse.json().catch(() => ({}))
      if (!resultResponse.ok) {
        return NextResponse.json({
          error: 'Result fetch failed',
          message: result?.detail || result?.error || `Provider returned HTTP ${resultResponse.status}.`
        }, { status: resultResponse.status })
      }
      const videoUrl = result.video?.url || result.output?.video?.url || result.video_url || null
      const failure = result.error || result.message || null
      return NextResponse.json({
        taskId: params.id,
        status: videoUrl ? 'COMPLETED' : 'FAILED',
        videoUrl,
        failure: videoUrl ? null : failure || 'The provider completed the request without returning a video URL.'
      })
    }

    const response = await fetch(url, {
      headers, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000)
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      return NextResponse.json({
        error: 'Status check failed',
        message: data?.message || data?.detail || `Provider returned HTTP ${response.status}.`
      }, { status: response.status })
    }

    const rawStatus = String(data.status || data.state || 'processing').toLowerCase()
    const status = ['succeeded', 'success', 'complete', 'completed'].includes(rawStatus)
      ? 'COMPLETED'
      : ['failed', 'error', 'canceled', 'cancelled'].includes(rawStatus)
        ? 'FAILED'
        : rawStatus.toUpperCase()
    const firstOutput = data.output?.[0]
    const videoUrl =
      (typeof firstOutput === 'string' ? firstOutput : firstOutput?.url) ||
      data.output?.video?.url ||
      data.video?.url ||
      data.assets?.video ||
      data.video_url ||
      data.url ||
      null
    const failure = data.failure_reason || data.failure || data.error?.message || data.failure_reason || null

    return NextResponse.json({
      taskId: params.id,
      status: status === 'COMPLETED' && !videoUrl ? 'FAILED' : status,
      videoUrl,
      failure: videoUrl ? null : failure || (status === 'COMPLETED' ? 'The provider completed the task without returning a video URL.' : null)
    })
  } catch (error: any) {
    return NextResponse.json({
      error: 'Status check failed',
      message: error?.name === 'TimeoutError' ? 'Status request timed out.' : 'Could not check this task with the selected provider.'
    }, { status: 502 })
  }
}
