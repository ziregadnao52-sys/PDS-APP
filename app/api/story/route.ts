import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const maxDuration = 60

const ALLOWED_HOSTS = new Set([
  'api.openai.com', 'openrouter.ai', 'api.groq.com', 'api.together.xyz',
  'api.deepseek.com', 'api.mistral.ai', 'api.cerebras.ai',
])

function safeEndpoint(input: unknown): URL | null {
  if (typeof input !== 'string' || input.length > 500) return null
  try {
    const url = new URL(input)
    if (url.protocol !== 'https:' || !ALLOWED_HOSTS.has(url.hostname) || url.username || url.password || url.search || url.hash) return null
    return url
  } catch { return null }
}

function isAllowedPrompt(value: string): boolean {
  const lower = value.toLowerCase()
  return !['pornographic', 'explicit sexual', 'sexualized minor', 'graphic gore', 'dismemberment', 'mutilation'].some(term => lower.includes(term))
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const endpoint = safeEndpoint(body.endpoint)
    const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : ''
    const model = typeof body.model === 'string' ? body.model.trim() : ''
    const idea = typeof body.idea === 'string' ? body.idea.trim() : ''
    const sceneCount = Number(body.sceneCount)
    if (!endpoint) return NextResponse.json({ error: 'Unsupported endpoint', message: 'Use HTTPS with a supported OpenAI-compatible host: OpenAI, OpenRouter, Groq, Together, DeepSeek, Mistral, or Cerebras.' }, { status: 400 })
    if (!apiKey || apiKey.length > 4096 || !model || model.length > 160) return NextResponse.json({ error: 'Provider required', message: 'Enter a valid API key and model name.' }, { status: 400 })
    if (!idea || idea.length > 8000 || !isAllowedPrompt(idea)) return NextResponse.json({ error: 'Invalid story idea', message: 'Enter an age-appropriate story idea of up to 8,000 characters.' }, { status: 400 })
    if (!Number.isInteger(sceneCount) || sceneCount < 1 || sceneCount > 10) return NextResponse.json({ error: 'Invalid scene count' }, { status: 400 })

    const base = endpoint.toString().replace(/\/$/, '')
    const target = new URL(base.endsWith('/chat/completions') ? base : base + '/chat/completions')
    const upstream = await fetch(target, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        temperature: 0.8,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: 'You are a professional screenwriter and film storyboard artist. Return only valid JSON with keys title, logline, synopsis, characters (array of {name, description}), scenes (array of {title, description, visualPrompt, camera, dialogue}), and screenplay. Make every scene distinct and cinematic. Keep content age-appropriate and non-graphic. visualPrompt must be a concise standalone video-generation prompt that avoids copyrighted characters or living artists.',
          },
          {
            role: 'user',
            content: JSON.stringify({
              title: String(body.title || '').slice(0, 160),
              genre: String(body.genre || 'drama').slice(0, 80),
              idea,
              characters: String(body.characters || '').slice(0, 3000),
              visualStyle: String(body.visualStyle || 'Cinematic').slice(0, 80),
              sceneCount,
            }),
          },
        ],
      }),
      signal: AbortSignal.timeout(55000),
      cache: 'no-store',
    })
    if (!upstream.ok) {
      const detail = (await upstream.text()).slice(0, 1200)
      return NextResponse.json({ error: 'Text provider failed', message: 'Provider returned HTTP ' + upstream.status + '. Check the model, key, and provider quota.', detail }, { status: 502 })
    }
    const payload = await upstream.json()
    const content = payload?.choices?.[0]?.message?.content
    if (typeof content !== 'string' || !content.trim()) return NextResponse.json({ error: 'Empty response', message: 'The text provider returned no screenplay content.' }, { status: 502 })
    let story: any
    try { story = JSON.parse(content) } catch {
      return NextResponse.json({ error: 'Invalid AI response', message: 'The provider did not return valid JSON. Try a model that supports JSON output.' }, { status: 502 })
    }
    if (!Array.isArray(story.scenes) || story.scenes.length < 1) return NextResponse.json({ error: 'Incomplete AI response', message: 'The model did not return any scenes.' }, { status: 502 })
    story.scenes = story.scenes.slice(0, sceneCount)
    story.screenplay = typeof story.screenplay === 'string' ? story.screenplay.slice(0, 30000) : ''
    return NextResponse.json({ story })
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'TimeoutError'
    return NextResponse.json({ error: timedOut ? 'Provider timeout' : 'Story generation failed', message: timedOut ? 'The text provider took too long. Try again.' : 'Unable to contact the text provider.' }, { status: timedOut ? 504 : 500 })
  }
}
