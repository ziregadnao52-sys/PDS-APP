'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import BottomNav from '../bottom-nav'

const VAULT = 'storyforge-provider-vault-v1'
const VAULT_KEY = 'storyforge-provider-vault-key-v1'

async function activeProvider(): Promise<any | null> {
  const packedText = localStorage.getItem(VAULT)
  const raw = sessionStorage.getItem(VAULT_KEY)
  if (!packedText || !raw) return null
  try {
    const bytes = new Uint8Array(raw.match(/.{2}/g)!.map(x => parseInt(x, 16)))
    const key = await crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['decrypt'])
    const packed = Uint8Array.from(atob(packedText), c => c.charCodeAt(0))
    const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: packed.slice(0, 12) }, key, packed.slice(12))
    const items = JSON.parse(new TextDecoder().decode(clear))
    return items.find((p: any) => p.active) || null
  } catch { return null }
}

type Scene = { id: number; title: string; prompt: string; status: 'pending' | 'generating' | 'completed' | 'failed'; videoUrl?: string; error?: string }

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const MOVIE_PROJECT_KEY = 'storyforge-movie-studio-project-v1'
const DISCOVER_KEY = 'storyforge-generated-videos-v1'
function saveSceneToDiscover(scene: Scene, movieTitle: string, videoUrl: string) {
  try {
    const current = JSON.parse(localStorage.getItem(DISCOVER_KEY) || '[]')
    const item = { id: `movie-scene-${movieTitle}-${scene.id}-${videoUrl.slice(-24)}`, title: `${movieTitle || 'Untitled Movie'} — ${scene.title}`, genre: 'Original', videoUrl, createdAt: new Date().toISOString(), duration: 'Generated clip', label: 'Movie Studio scene', episode: `SCENE ${String(scene.id).padStart(2, '0')}` }
    const next = Array.isArray(current) ? [item, ...current.filter((v: any) => v.id !== item.id)].slice(0, 100) : [item]
    localStorage.setItem(DISCOVER_KEY, JSON.stringify(next))
  } catch { /* Keep generation successful even if browser storage is unavailable. */ }
}

export default function MovieStudioPage() {
  const [title, setTitle] = useState('')
  const [idea, setIdea] = useState('')
  const [characters, setCharacters] = useState('')
  const [style, setStyle] = useState('Cinematic')
  const [ratio, setRatio] = useState('16:9')
  const [count, setCount] = useState(3)
  const [targetRuntime, setTargetRuntime] = useState('')
  const [clipDuration, setClipDuration] = useState('')
  const [scenes, setScenes] = useState<Scene[]>([])
  const [running, setRunning] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    try {
      const prefs = JSON.parse(localStorage.getItem('storyforge-video-preferences-v1') || '{}')
      if (['16:9','9:16','1:1'].includes(prefs.ratio)) setRatio(prefs.ratio)
      const saved = JSON.parse(localStorage.getItem(MOVIE_PROJECT_KEY) || 'null')
      if (!saved || !Array.isArray(saved.scenes)) return
      setTitle(saved.title || '')
      setIdea(saved.idea || '')
      setCharacters(saved.characters || '')
      setStyle(saved.style || 'Cinematic')
      setRatio(saved.ratio || '16:9')
      setCount(Number(saved.count) || 3)
      setTargetRuntime(saved.targetRuntime || '')
      setClipDuration(saved.clipDuration || '')
      setScenes(saved.scenes)
      setMessage('Na-restore ang huling scene plan. Maaari mong i-retry ang pending o failed scenes.')
    } catch { /* Ignore an invalid saved draft. */ }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(MOVIE_PROJECT_KEY, JSON.stringify({ title, idea, characters, style, ratio, count, targetRuntime, clipDuration, scenes }))
    } catch { /* Storage may be unavailable or full. */ }
  }, [title, idea, characters, style, ratio, count, targetRuntime, clipDuration, scenes])

  function planScenes() {
    if (!idea.trim()) { setError('Ilagay muna ang story idea.'); return }
    const beats = [
      'Opening: establish the setting, introduce the main character, and show the starting situation.',
      'Inciting moment: introduce the main challenge or mystery that changes the character’s plans.',
      'First response: show the character making a choice and taking the first meaningful step.',
      'Complication: add a new obstacle and raise the emotional stakes.',
      'Turning point: reveal important information and force a difficult decision.',
      'Climax: bring the central conflict to its decisive confrontation.',
      'Resolution: show the outcome and how the characters have changed.',
      'Epilogue: end with a memorable final image that leaves a clear emotional impression.',
      'Bonus scene: deepen a relationship or reveal a new story detail.',
      'Final scene: close the episode with a satisfying ending.'
    ]
    const next: Scene[] = Array.from({ length: count }, (_, i) => ({
      id: i + 1,
      title: `Scene ${i + 1} — ${beats[i].split(':')[0]}`,
      prompt: `Create scene ${i + 1} of the same continuous film, titled "${title || 'Untitled'}". Genre/story premise: ${idea}. Characters and fixed appearance: ${characters || 'Keep the same main characters consistent throughout.'}. Visual style: ${style}. Aspect ratio: ${ratio}. Story beat: ${beats[i]} Maintain continuity with previous scenes: same character faces, clothing, locations, lighting language, and visual design. No title cards, no subtitles, no logos. Cinematic, coherent action, age-appropriate.`,
      status: 'pending'
    }))
    setScenes(next)
    setError('')
    setMessage('Nabuo ang scene plan. Pindutin ang Generate scenes para gumawa ng clips nang sunod-sunod.')
  }

  async function generateAll() {
    if (!scenes.length) { setError('Gumawa muna ng scene plan.'); return }
    let provider: any = null
    try { provider = await activeProvider() } catch { setError('Hindi mabasa ang saved provider. I-open ulit ang Video Providers sa parehong browser tab at i-check ang active provider.'); return }
    if (!provider?.apiKey || !provider?.providerId) {
      setError('Walang active provider. I-set up muna sa Video Providers.')
      return
    }
    setRunning(true); setError('')
    let completed = 0
    for (const scene of scenes) {
      // Keep successful clips intact when retrying after a later scene fails.
      if (scene.status === 'completed' && scene.videoUrl) {
        completed++
        continue
      }
      setScenes(prev => prev.map(s => s.id === scene.id ? { ...s, status: 'generating', error: undefined } : s))
      setMessage(`Generating scene ${scene.id} of ${scenes.length}...`)
      try {
        const start = await fetch('/api/generate', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: scene.prompt, aspectRatio: ratio, ...(clipDuration ? { duration: Number(clipDuration) } : {}), provider: { providerId: provider.providerId, apiKey: provider.apiKey } })
        })
        const startData = await start.json().catch(() => ({}))
        if (!start.ok) throw new Error(startData.message || startData.error || `Hindi nasimulan ang generation (HTTP ${start.status}).`)
        if (typeof startData.taskId !== 'string' || !startData.taskId.trim()) throw new Error('Tinanggap ng provider ang request pero walang task ID sa response. Hindi makakapag-poll ng status.')
        let finished = false
        for (let attempt = 0; attempt < 3600; attempt++) {
          await wait(3000)
          let statusResponse: Response
          let statusData: any
          try {
            statusResponse = await fetch(`/api/status/${encodeURIComponent(startData.taskId)}`, {
              headers: { 'x-provider-key': provider.apiKey, 'x-provider-id': provider.providerId }
            })
            statusData = await statusResponse.json().catch(() => ({}))
          } catch {
            setMessage(`Scene ${scene.id}: temporary network issue while checking status; retrying…`)
            continue
          }
          if (!statusResponse.ok) {
            const statusCode = statusResponse.status
            if (statusCode >= 500 || statusCode === 429) {
              setMessage(`Scene ${scene.id}: provider is temporarily unavailable; retrying…`)
              continue
            }
            throw new Error(statusData.message || `Status check failed (HTTP ${statusCode}).`)
          }
          const status = String(statusData.status || '').toUpperCase()
          if (['SUCCEEDED', 'SUCCESS', 'COMPLETE', 'COMPLETED'].includes(status)) {
            if (!statusData.videoUrl) throw new Error('Natapos ang task pero walang video URL sa provider response.')
            setScenes(prev => prev.map(s => s.id === scene.id ? { ...s, status: 'completed', videoUrl: statusData.videoUrl } : s))
            saveSceneToDiscover(scene, title, statusData.videoUrl)
            completed++; finished = true; break
          }
          if (['FAILED', 'ERROR', 'CANCELED', 'CANCELLED'].includes(status)) throw new Error(statusData.failure || 'Nabigo ang scene.')
          setMessage(`Scene ${scene.id}/${scenes.length}: ${status || 'PROCESSING'} · ${completed} completed`)
        }
        if (!finished) throw new Error('Nag-timeout ang provider task matapos ang 3 oras. Maaari mong i-retry ang scene.')
      } catch (e: any) {
        setScenes(prev => prev.map(s => s.id === scene.id ? { ...s, status: 'failed', error: e?.message || 'Generation failed' } : s))
        setError(`Huminto sa scene ${scene.id}: ${e?.message || 'Generation failed'}. Maaari mong i-retry ang natitirang scenes sa susunod na run.`)
        break
      }
    }
    setRunning(false)
    setMessage(`Tapos ang run: ${completed} sa ${scenes.length} scenes ang successful. I-download ang clips sa ibaba.`)
  }

  return <main className="sf-movie-page min-h-screen bg-slate-950 text-slate-100">
    <header className="border-b border-slate-800 px-4 py-4">
      <div className="mx-auto flex max-w-5xl items-center justify-between">
        <div><p className="text-xl font-bold">🎬 StoryForge Movie Studio</p><p className="text-xs text-slate-400">Scene-by-scene video generation</p></div>
        <Link href="/dashboard" className="text-sm text-indigo-300 underline">Back to dashboard</Link>
      </div>
    </header>
    <div className="mx-auto grid max-w-5xl gap-6 px-4 py-6 lg:grid-cols-5">
      <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5 lg:col-span-2">
        <h1 className="text-lg font-semibold">Movie setup</h1>
        <label className="block text-sm">Movie / episode title<input value={title} onChange={e => setTitle(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3" placeholder="My story" /></label>
        <label className="block text-sm">Story idea<textarea value={idea} onChange={e => setIdea(e.target.value)} rows={5} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3" placeholder="Describe the story from beginning to end..." /></label>
        <label className="block text-sm">Main characters / appearance<textarea value={characters} onChange={e => setCharacters(e.target.value)} rows={3} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3" placeholder="Names, roles, consistent visual details..." /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm">Visual style<select value={style} onChange={e => setStyle(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3">{['Cinematic','Anime','Realistic','Fantasy','Noir','Cyberpunk','Watercolor'].map(x => <option key={x}>{x}</option>)}</select></label>
          <label className="text-sm">Aspect ratio<select value={ratio} onChange={e => setRatio(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"><option>16:9</option><option>9:16</option><option>1:1</option></select></label>
        </div>
        <label className="block text-sm">Video duration per clip<input type="number" min={5} max={10} step={5} value={clipDuration} onChange={e => setClipDuration(e.target.value === '' ? '' : (Number(e.target.value) >= 8 ? '10' : '5'))} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3" placeholder="Leave blank for provider default" /><span className="mt-1 block text-xs text-slate-400">Built-in adapters currently support 5- or 10-second clips. Actual provider limits and costs still apply.</span></label>
        <label className="block text-sm">Target movie runtime (optional, up to 180 minutes)<input type="number" min={1} max={180} value={targetRuntime} onChange={e => setTargetRuntime(e.target.value === '' ? '' : String(Math.max(1, Math.min(180, Number(e.target.value) || 1))))} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3" placeholder="e.g. 90" /><span className="mt-1 block text-xs text-slate-400">Planning target only. Actual clip length is controlled by the connected provider.</span></label>
        <label className="block text-sm">Number of scenes (1–10)<input type="number" min={1} max={10} value={count} onChange={e => setCount(Math.max(1, Math.min(10, Number(e.target.value) || 1)))} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3" /></label>
        <button onClick={planScenes} disabled={running} className="w-full rounded-lg bg-slate-700 px-4 py-3 font-semibold disabled:opacity-50">1. Create scene plan</button>
        <button onClick={generateAll} disabled={running || !scenes.length} className="w-full rounded-lg bg-indigo-600 px-4 py-3 font-semibold disabled:opacity-50">{running ? 'Generating scenes…' : '2. Generate all scene clips'}</button>
        <Link href="/dashboard/providers" className="block text-center text-sm text-indigo-300 underline">Configure video provider / API key</Link>
        <Link href="/dashboard/discover" className="block text-center text-sm text-amber-300 underline">Open Discover →</Link>
        {message && <p aria-live="polite" className="rounded-lg bg-slate-800 p-3 text-sm">{message}</p>}
        {error && <p role="alert" className="rounded-lg border border-red-800 bg-red-950 p-3 text-sm text-red-200">{error}</p>}
      </section>
      <section className="space-y-4 lg:col-span-3">
        <div><h2 className="text-lg font-semibold">Scene timeline</h2><p className="text-sm text-slate-400">Each scene is submitted separately. {targetRuntime ? `Target story runtime: ${targetRuntime} minutes.` : 'No overall runtime selected.'} A provider task may be polled for up to 3 hours.</p></div>
        {!scenes.length && <div className="rounded-xl border border-dashed border-slate-700 p-10 text-center text-slate-400">Your scene plan will appear here.</div>}
        {scenes.map(scene => <article key={scene.id} className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center justify-between gap-3"><h3 className="font-semibold">{scene.title}</h3><span className={`rounded-full px-2 py-1 text-xs ${scene.status === 'completed' ? 'bg-emerald-900 text-emerald-200' : scene.status === 'failed' ? 'bg-red-900 text-red-200' : scene.status === 'generating' ? 'bg-amber-900 text-amber-200' : 'bg-slate-800 text-slate-300'}`}>{scene.status}</span></div>
          <p className="text-sm text-slate-400">{scene.prompt.slice(0, 260)}…</p>
          {scene.error && <p className="text-sm text-red-300">{scene.error}</p>}
          {scene.videoUrl && <><video src={scene.videoUrl} controls playsInline className="w-full rounded-lg bg-black" /><a href={scene.videoUrl} target="_blank" rel="noreferrer" className="inline-block text-sm text-indigo-300 underline">Open / download scene {scene.id}</a></>}
        </article>)}
        <p className="rounded-lg border border-amber-900 bg-amber-950/40 p-3 text-xs text-amber-200">Important: 3 hours is the maximum provider-task wait window, not a promise that one generated clip will be 3 hours long. The current adapters submit 5- or 10-second clips, do not stitch clips into one movie file, and cannot guarantee character identity across clips. The optional runtime is a planning target only. Actual clip limits, processing time, and costs depend on your provider.</p>
      </section>
    </div>
  <BottomNav />
  </main>
}
