'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import BottomNav from '../bottom-nav'
import { uploadPublicVideo } from '../../../lib/public-video-library'

const PROVIDER_STORAGE = 'storyforge-provider-vault-v1'
const PROVIDER_KEY_STORAGE = 'storyforge-provider-vault-key-v1'
async function readActiveProvider(): Promise<any | null> {
  const packedText = localStorage.getItem(PROVIDER_STORAGE)
  const raw = sessionStorage.getItem(PROVIDER_KEY_STORAGE)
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

const GENRES = [
  { value: 'fantasy', label: 'Fantasy', emoji: '🐉' },
  { value: 'sci-fi', label: 'Sci-Fi', emoji: '🚀' },
  { value: 'mystery', label: 'Mystery', emoji: '🔍' },
  { value: 'romance', label: 'Romance', emoji: '💕' },
  { value: 'thriller', label: 'Thriller', emoji: '😨' },
  { value: 'comedy', label: 'Comedy', emoji: '😂' },
  { value: 'drama', label: 'Drama', emoji: '🎭' },
  { value: 'adventure', label: 'Adventure', emoji: '🗺️' },
  { value: 'horror', label: 'Horror', emoji: '👻' },
  { value: 'historical', label: 'Historical', emoji: '🏛️' },
]

const VISUAL_STYLES = [
  'Cinematic', 'Anime', 'Realistic', 'Watercolor', 'Oil Painting',
  'Cyberpunk', 'Vintage', 'Minimalist', 'Surreal', 'Noir'
]

interface StoryboardCard {
  id: string
  sceneNumber: number
  title: string
  description: string
  status: 'pending' | 'generating' | 'completed' | 'failed'
}

export default function Dashboard() {
  const [createMode, setCreateMode] = useState<'choose' | 'create' | 'upload'>('choose')
  const [genre, setGenre] = useState('fantasy')
  const [title, setTitle] = useState('')
  const [storyIdea, setStoryIdea] = useState('')
  const [characters, setCharacters] = useState('')
  const [visualStyle, setVisualStyle] = useState('Cinematic')
  const [aspectRatio, setAspectRatio] = useState('16:9')
  const [sceneCount, setSceneCount] = useState(3)
  const [videoDuration, setVideoDuration] = useState('')
  const [storyboardCards, setStoryboardCards] = useState<StoryboardCard[]>([])
  const [screenplay, setScreenplay] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [taskId, setTaskId] = useState<string | null>(null)
  const [taskStatus, setTaskStatus] = useState<string>('')
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [textApiKey, setTextApiKey] = useState('')
  const [textApiBase, setTextApiBase] = useState('https://api.openai.com/v1')
  const [textModel, setTextModel] = useState('gpt-4o-mini')
  const [isGeneratingStory, setIsGeneratingStory] = useState(false)
  const [storyMessage, setStoryMessage] = useState('')
  const [publicFile, setPublicFile] = useState<File | null>(null)
  const [publicTitle, setPublicTitle] = useState('')
  const [publicUploader, setPublicUploader] = useState('')
  const [publicGenre, setPublicGenre] = useState('Drama')
  const [publicKind, setPublicKind] = useState<'Short Drama'|'Movie'|'Series'|'AI Story'|'Other'>('Short Drama')
  const [publicDescription, setPublicDescription] = useState('')
  const [publicAgreed, setPublicAgreed] = useState(false)
  const [publicUploading, setPublicUploading] = useState(false)
  const [publicNotice, setPublicNotice] = useState('')

  useEffect(() => { try { const prefs = JSON.parse(localStorage.getItem('storyforge-video-preferences-v1') || '{}'); if (['16:9','9:16','1:1'].includes(prefs.ratio)) setAspectRatio(prefs.ratio) } catch {} }, [])

  const generateAiScreenplay = async () => {
    if (!storyIdea.trim()) { setError('Please enter a story idea first.'); return }
    if (!textApiKey.trim() || !textModel.trim() || !textApiBase.trim()) {
      setError('Add a compatible text-AI endpoint, model, and API key in the Text AI section.')
      return
    }
    setIsGeneratingStory(true)
    setError(null)
    setStoryMessage('Generating screenplay and scene prompts…')
    try {
      const response = await fetch('/api/story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint: textApiBase, model: textModel, apiKey: textApiKey,
          title, genre, idea: storyIdea, characters, visualStyle, sceneCount
        })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || data.error || 'Story generation failed.')
      const story = data.story
      setTitle(story.title || title)
      setScreenplay(story.screenplay || '')
      setStoryboardCards((story.scenes || []).map((scene: any, index: number) => ({
        id: 'ai-scene-' + (index + 1),
        sceneNumber: index + 1,
        title: scene.title || 'Scene ' + (index + 1),
        description: [scene.description, scene.visualPrompt, scene.camera, scene.dialogue].filter(Boolean).join(' — '),
        status: 'pending' as const
      })))
      if (Array.isArray(story.characters) && story.characters.length) {
        setCharacters(story.characters.map((character: any) => character.name + ': ' + character.description).join('\n'))
      }
      setStoryMessage('AI screenplay and scene prompts generated. Review them before video rendering.')
    } catch (err) {
      setStoryMessage('')
      setError(err instanceof Error ? err.message : 'Unable to generate the screenplay.')
    } finally {
      setIsGeneratingStory(false)
    }
  }

  const generateStoryboard = () => {
    const cards: StoryboardCard[] = []
    for (let i = 1; i <= sceneCount; i++) {
      cards.push({
        id: `scene-${i}`,
        sceneNumber: i,
        title: `Scene ${i}`,
        description: `${genre} scene ${i} - ${storyIdea || 'Your story unfolds here'}`,
        status: 'pending'
      })
    }
    setStoryboardCards(cards)
    
    // Generate sample screenplay
    let script = `SCREENPLAY: ${title || 'Untitled'}\n\nGenre: ${genre}\nVisual Style: ${visualStyle}\n\nFADE IN:\n\n`
    for (let i = 1; i <= sceneCount; i++) {
      script += `\nSCENE ${i}\n${storyIdea || 'Your story begins...'}\n\n`
    }
    script += '\nFADE OUT.'
    setScreenplay(script)
  }

  const handleGenerateVideo = async () => {
    if (!storyIdea.trim()) {
      setError('Please enter a story idea')
      return
    }

    const provider = await readActiveProvider()
    if (!provider?.apiKey || !provider?.providerId) { setError('Please add your video generation provider API key first.'); return }

    setIsGenerating(true)
    setError(null)
    setTaskStatus('Starting generation...')

    try {
      const prompt = `${title || 'Untitled'} - ${genre} genre. ${storyIdea}. Characters: ${characters || 'Various characters'}. Style: ${visualStyle}.`
      
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, aspectRatio, ...(videoDuration ? { duration: Number(videoDuration) } : {}), provider: { providerId: provider.providerId, apiKey: provider.apiKey } })
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(data.message || data.error || 'Generation failed')
      }

      if (typeof data.taskId !== 'string' || !data.taskId.trim()) throw new Error('Provider accepted the request but did not return a task ID. Check the provider adapter and try again.')
      setTaskId(data.taskId)
      setTaskStatus('Task created. Polling for status...')

      // Poll sequentially to avoid overlapping requests. Keep the task alive for up to 3 hours.
      let generationFinished = false
      let fatalPollError: string | null = null
      for (let attempt = 0; attempt < 3600; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 3000))
        try {
          const statusResponse = await fetch(`/api/status/${encodeURIComponent(data.taskId)}`, {
            headers: { 'x-provider-key': provider.apiKey, 'x-provider-id': provider.providerId }
          })
          const statusData = await statusResponse.json().catch(() => ({}))
          if (!statusResponse.ok) {
            if (statusResponse.status === 429 || statusResponse.status >= 500) {
              setTaskStatus(`Provider temporarily unavailable (HTTP ${statusResponse.status}); retrying…`)
              continue
            }
            fatalPollError = statusData.message || `Status check failed (HTTP ${statusResponse.status}).`
            generationFinished = true
            break
          }
          const normalizedStatus = String(statusData.status || '').toUpperCase()
          setTaskStatus(`Status: ${normalizedStatus || 'PROCESSING'}`)
          if (['SUCCEEDED', 'SUCCESS', 'COMPLETE', 'COMPLETED'].includes(normalizedStatus)) {
            generationFinished = true
            if (!statusData.videoUrl) fatalPollError = 'Generation completed, but the provider did not return a video URL.'
            else setVideoUrl(statusData.videoUrl)
            if (statusData.videoUrl) {
              try {
                const parsed = JSON.parse(localStorage.getItem('storyforge-generated-videos-v1') || '[]')
                const saved = Array.isArray(parsed) ? parsed : []
                saved.unshift({ id: data.taskId, title: title || 'Untitled story', genre, videoUrl: statusData.videoUrl, createdAt: new Date().toISOString(), label: 'Generated video' })
                localStorage.setItem('storyforge-generated-videos-v1', JSON.stringify(saved.slice(0, 100)))
              } catch { setTaskStatus('Video generated, but browser storage is unavailable. Keep the video URL or download the clip now.') }
            }
            setTaskStatus('Video generation complete!')
            break
          }
          if (['FAILED', 'ERROR', 'CANCELED', 'CANCELLED'].includes(normalizedStatus)) {
            generationFinished = true
            fatalPollError = statusData.failure || 'Generation failed'
            break
          }
        } catch (pollError: any) {
          setTaskStatus(pollError?.message || 'Temporary network error; retrying…')
        }
      }
      if (fatalPollError) throw new Error(fatalPollError)
      if (!generationFinished) throw new Error('Generation timed out after 3 hours. Check your provider dashboard before retrying.')
      setIsGenerating(false)

    } catch (err: any) {
      setError(err.message || 'Failed to start video generation')
      setIsGenerating(false)
    }
  }

  const publishPublicVideo = async () => {
    if (!publicFile || !publicTitle.trim() || !publicUploader.trim() || !publicAgreed) return
    setPublicUploading(true)
    setPublicNotice('')
    try {
      const video = await uploadPublicVideo({ file: publicFile, title: publicTitle, uploaderName: publicUploader, genre: publicGenre, kind: publicKind, description: publicDescription })
      setPublicNotice(`Published “${video.title}” to the public ZSA Library. It can now be searched by title.`)
      setPublicFile(null)
      setPublicTitle('')
      setPublicDescription('')
      setPublicAgreed(false)
    } catch (err) {
      setPublicNotice(err instanceof Error ? err.message : 'Unable to publish this video.')
    } finally {
      setPublicUploading(false)
    }
  }

  return (
    <div className="sf-creator-page min-h-screen bg-[#090909] text-white">
      <header className="border-b border-[#302719] bg-[#11100e] shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex flex-wrap items-center gap-3">
            <Link href="/dashboard/providers" className="text-sm text-amber-300 underline">Video Providers / BYOK</Link>
            <Link href="/dashboard/movie" className="text-sm text-indigo-600 underline">Movie Studio</Link>
            <Link href="/dashboard" className="text-xl font-bold text-amber-300 sm:text-2xl">
              🎬 ZSA Creator
            </Link>
            </div>
            <Link 
              href="/" 
              className="text-sm text-slate-300 hover:text-white"
            >
              ← Home
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {createMode === 'choose' && (
          <section className="mx-auto flex min-h-[65vh] max-w-3xl flex-col items-center justify-center text-center">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.35em] text-amber-500">ZSA Studio</p>
            <h1 className="mb-3 text-3xl font-bold text-white sm:text-4xl">What would you like to do?</h1>
            <p className="mb-9 max-w-lg text-sm text-slate-400">Choose how you want to add a video. The tools will appear after you select an option.</p>
            <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
              <button type="button" onClick={() => setCreateMode('create')} className="group rounded-2xl border border-amber-500/40 bg-[#17130e] p-7 text-left transition hover:border-amber-400 hover:bg-[#211a10]">
                <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-xl bg-amber-500/15 text-3xl">✦</span>
                <span className="block text-xl font-bold text-amber-300">Create your video</span>
                <span className="mt-2 block text-sm text-slate-400">Open the AI story and video creation tools.</span>
              </button>
              <button type="button" onClick={() => setCreateMode('upload')} className="group rounded-2xl border border-amber-500/40 bg-[#17130e] p-7 text-left transition hover:border-amber-400 hover:bg-[#211a10]">
                <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-xl bg-amber-500/15 text-3xl">↑</span>
                <span className="block text-xl font-bold text-amber-300">Upload your video</span>
                <span className="mt-2 block text-sm text-slate-400">Share your own video with the ZSA community.</span>
              </button>
            </div>
          </section>
        )}
        {createMode === 'upload' && (
          <section className="mx-auto max-w-2xl">
            <button type="button" onClick={() => setCreateMode('choose')} className="mb-5 text-sm text-amber-300 hover:text-amber-200">← Back to options</button>
            {/* Public video upload */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold mb-2">Publish Your Own Video</h2>
              <p className="text-sm text-gray-600 mb-4">Upload a video to the shared ZSA Library. Once published, it can appear in Discover and For You and other users can find it by title.</p>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Video file</label>
                  <input type="file" accept="video/mp4,video/webm,video/quicktime,video/x-m4v" onChange={e => setPublicFile(e.target.files?.[0] || null)} className="w-full text-sm" />
                  <p className="mt-1 text-xs text-gray-500">MP4, WebM, MOV or M4V · maximum 50 MB</p>
                  {publicFile && <p className="mt-1 text-xs text-gray-700">{publicFile.name}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Video title</label>
                  <input value={publicTitle} onChange={e => setPublicTitle(e.target.value)} maxLength={120} placeholder="Enter video title" className="w-full rounded-md border border-gray-300 px-3 py-2" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Uploader name</label>
                  <input value={publicUploader} onChange={e => setPublicUploader(e.target.value)} maxLength={60} placeholder="Your creator name" className="w-full rounded-md border border-gray-300 px-3 py-2" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Genre</label>
                    <select value={publicGenre} onChange={e => setPublicGenre(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2">
                      {['Drama','Action','Comedy','Fantasy','Sci-Fi','Romance','Mystery','Horror','Animation','Documentary','Original'].map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Video type</label>
                    <select value={publicKind} onChange={e => setPublicKind(e.target.value as typeof publicKind)} className="w-full rounded-md border border-gray-300 px-3 py-2">
                      {['Short Drama','Movie','Series','AI Story','Other'].map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description (optional)</label>
                  <textarea value={publicDescription} onChange={e => setPublicDescription(e.target.value)} maxLength={1000} rows={3} placeholder="Tell viewers about your video..." className="w-full rounded-md border border-gray-300 px-3 py-2" />
                </div>
                <label className="flex items-start gap-2 text-xs text-gray-600">
                  <input type="checkbox" checked={publicAgreed} onChange={e => setPublicAgreed(e.target.checked)} className="mt-0.5" />
                  <span>I own this video or have permission to share it publicly. I understand that everyone can watch it and that I should not include private personal information or unsafe content.</span>
                </label>
                <button type="button" onClick={publishPublicVideo} disabled={publicUploading || !publicFile || !publicTitle.trim() || !publicUploader.trim() || !publicAgreed} className="w-full rounded-md bg-gradient-to-r from-amber-500 to-yellow-600 px-4 py-3 font-semibold text-black disabled:opacity-50">
                  {publicUploading ? 'Uploading and publishing…' : 'Publish to Public Library'}
                </button>
                {publicNotice && <p role="status" className="text-sm text-gray-700">{publicNotice}</p>}
              </div>
            </div>
          </section>
        )}
        {createMode === 'create' && (
          <>
            <button type="button" onClick={() => setCreateMode('choose')} className="mb-5 text-sm text-amber-300 hover:text-amber-200">← Back to options</button>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left Column - Story Configuration */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Story Basics */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold mb-4">Story Details</h2>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Title
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Enter your story title"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Genre
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {GENRES.map((g) => (
                      <button
                        key={g.value}
                        onClick={() => setGenre(g.value)}
                        className={`px-3 py-2 rounded-md text-sm font-medium transition ${
                          genre === g.value
                            ? 'bg-indigo-600 text-white'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        {g.emoji} {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Story Idea
                  </label>
                  <textarea
                    value={storyIdea}
                    onChange={(e) => setStoryIdea(e.target.value)}
                    placeholder="Describe your story idea..."
                    rows={4}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Characters (optional)
                  </label>
                  <textarea
                    value={characters}
                    onChange={(e) => setCharacters(e.target.value)}
                    placeholder="List your main characters..."
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-4 space-y-3">
                  <div>
                    <h3 className="font-semibold text-gray-900">Text AI — real screenplay generation</h3>
                    <p className="text-xs text-gray-600 mt-1">OpenAI-compatible chat-completions endpoint. Your key is sent only for this request and is not saved by this app.</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">API Endpoint</label>
                    <input value={textApiBase} onChange={(e) => setTextApiBase(e.target.value)} placeholder="https://api.openai.com/v1" className="w-full px-3 py-2 border border-gray-300 rounded-md" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Model</label>
                      <input value={textModel} onChange={(e) => setTextModel(e.target.value)} placeholder="gpt-4o-mini" className="w-full px-3 py-2 border border-gray-300 rounded-md" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">API Key (not saved)</label>
                      <input type="password" autoComplete="off" value={textApiKey} onChange={(e) => setTextApiKey(e.target.value)} placeholder="Enter your text AI key" className="w-full px-3 py-2 border border-gray-300 rounded-md" />
                    </div>
                  </div>
                  <button type="button" onClick={generateAiScreenplay} disabled={isGeneratingStory} className="w-full rounded-md bg-indigo-600 px-4 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
                    {isGeneratingStory ? 'Generating AI screenplay…' : 'Generate AI Screenplay + Scene Prompts'}
                  </button>
                  {storyMessage && <p role="status" className="text-sm text-gray-700">{storyMessage}</p>}
                </div>
              </div>
            </div>

            {/* Visual Settings */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold mb-4">Visual Settings</h2>
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Visual Style
                  </label>
                  <select
                    value={visualStyle}
                    onChange={(e) => setVisualStyle(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {VISUAL_STYLES.map((style) => (
                      <option key={style} value={style}>{style}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Aspect Ratio
                  </label>
                  <select
                    value={aspectRatio}
                    onChange={(e) => setAspectRatio(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="16:9">16:9 (Landscape)</option>
                    <option value="9:16">9:16 (Portrait)</option>
                    <option value="1:1">1:1 (Square)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Scene Count
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={sceneCount}
                    onChange={(e) => setSceneCount(Math.max(1, Math.min(10, parseInt(e.target.value) || 1)))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Video duration per clip</label>
                <select value={videoDuration} onChange={e => setVideoDuration(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2">
                  <option value="">Provider default (5 seconds)</option><option value="5">5 seconds</option><option value="10">10 seconds</option>
                </select>
                <p className="mt-1 text-xs text-gray-500">Built-in provider adapters currently support 5- or 10-second clips.</p>
              </div>
              <button
                onClick={generateStoryboard}
                className="mt-4 w-full sm:w-auto px-6 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition"
              >
                Generate Storyboard
              </button>
            </div>

            {/* Storyboard Cards */}
            {storyboardCards.length > 0 && (
              <div className="bg-white rounded-lg shadow p-6">
                <h2 className="text-xl font-semibold mb-4">Storyboard</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {storyboardCards.map((card) => (
                    <div
                      key={card.id}
                      className="border rounded-lg p-4 hover:shadow-md transition"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-semibold text-indigo-600">
                          {card.title}
                        </span>
                        <span className={`text-xs px-2 py-1 rounded ${
                          card.status === 'completed' ? 'bg-green-100 text-green-800' :
                          card.status === 'generating' ? 'bg-yellow-100 text-yellow-800' :
                          card.status === 'failed' ? 'bg-red-100 text-red-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {card.status}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600">{card.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Screenplay Panel */}
            {screenplay && (
              <div className="bg-white rounded-lg shadow p-6">
                <h2 className="text-xl font-semibold mb-4">Screenplay</h2>
                <pre className="bg-gray-50 p-4 rounded-md text-sm overflow-x-auto whitespace-pre-wrap">
                  {screenplay}
                </pre>
              </div>
            )}
          </div>

          {/* Right Column - Generation & Preview */}
          <div className="space-y-6">
            
            {/* Generate Video */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold mb-4">Generate Video</h2>
              
              <button
                onClick={handleGenerateVideo}
                disabled={isGenerating || !storyIdea.trim()}
                className="w-full px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-md hover:from-indigo-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition font-semibold"
              >
                {isGenerating ? '⏳ Generating...' : '🎥 Generate Video'}
              </button>

              {error && (
                <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md">
                  <p className="text-sm text-red-800">{error}</p>
                </div>
              )}

              {taskStatus && (
                <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
                  <p className="text-sm text-blue-800">{taskStatus}</p>
                  {taskId && (
                    <p className="text-xs text-blue-600 mt-1">Task ID: {taskId}</p>
                  )}
                </div>
              )}
            </div>

            {/* Video Preview */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold mb-4">Video Preview</h2>
              
              {videoUrl ? (
                <div className="aspect-video bg-black rounded-md overflow-hidden">
                  <video
                    src={videoUrl}
                    controls
                    className="w-full h-full"
                  />
                </div>
              ) : (
                <div className="aspect-video bg-gray-100 rounded-md flex items-center justify-center">
                  <div className="text-center text-gray-400">
                    <p className="text-4xl mb-2">🎬</p>
                    <p className="text-sm">Your video will appear here</p>
                  </div>
                </div>
              )}
            </div>

            {/* Info Card */}
            <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4">
              <h3 className="font-semibold text-indigo-900 mb-2">💡 Connect your video provider</h3>
              <p className="text-sm text-indigo-800 mb-2">
                Add your own supported video API key in Video Providers. The current built-in adapters support Runway, Luma AI, fal.ai, and Replicate.
              </p>
              <a
                href="/dashboard/providers"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-indigo-600 hover:underline font-medium"
              >
                Configure Video Provider →
              </a>
            </div>
          </div>
        </div>
          </>
        )}
      </main>
      <BottomNav />
    </div>
  )
}
