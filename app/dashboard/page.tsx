'use client'

import { useState } from 'react'
import Link from 'next/link'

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
  const [genre, setGenre] = useState('fantasy')
  const [title, setTitle] = useState('')
  const [storyIdea, setStoryIdea] = useState('')
  const [characters, setCharacters] = useState('')
  const [visualStyle, setVisualStyle] = useState('Cinematic')
  const [aspectRatio, setAspectRatio] = useState('16:9')
  const [sceneCount, setSceneCount] = useState(3)
  const [storyboardCards, setStoryboardCards] = useState&lt;StoryboardCard[]&gt;([])
  const [screenplay, setScreenplay] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [taskId, setTaskId] = useState&lt;string | null&gt;(null)
  const [taskStatus, setTaskStatus] = useState&lt;string&gt;('')
  const [videoUrl, setVideoUrl] = useState&lt;string | null&gt;(null)
  const [error, setError] = useState&lt;string | null&gt;(null)

  const generateStoryboard = () => {
    const cards: StoryboardCard[] = []
    for (let i = 1; i &lt;= sceneCount; i++) {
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
    for (let i = 1; i &lt;= sceneCount; i++) {
      script += `\nSCENE ${i}\n${storyIdea || 'Your story begins...'}\n\n`
    }
    script += '\nFADE OUT.'
    setScreenplay(script)
  }

  const handleGenerateVideo = async () =&gt; {
    if (!storyIdea.trim()) {
      setError('Please enter a story idea')
      return
    }

    const provider = await readActiveProvider()
    if (!provider?.apiKey) { setError('Please add your video generation provider API key first.'); return }

    setIsGenerating(true)
    setError(null)
    setTaskStatus('Starting generation...')

    try {
      const prompt = `${title || 'Untitled'} - ${genre} genre. ${storyIdea}. Characters: ${characters || 'Various characters'}. Style: ${visualStyle}.`
      
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, aspectRatio, duration: 5, provider: { apiKey: provider.apiKey, endpoint: provider.endpoint, model: provider.model } })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || data.error || 'Generation failed')
      }

      setTaskId(data.taskId)
      setTaskStatus('Task created. Polling for status...')

      // Poll for status
      const pollInterval = setInterval(async () =&gt; {
        try {
          const statusResponse = await fetch(`/api/status/${data.taskId}`, { headers: { 'x-provider-key': provider.apiKey, 'x-provider-endpoint': provider.endpoint, 'x-provider-model': provider.model } })
          const statusData = await statusResponse.json()

          setTaskStatus(`Status: ${statusData.status}`)

          if (['SUCCEEDED', 'SUCCESS', 'COMPLETE', 'COMPLETED'].includes(String(statusData.status).toUpperCase())) {
            clearInterval(pollInterval)
            setVideoUrl(statusData.videoUrl)
            setTaskStatus('Video generation complete!')
            setIsGenerating(false)
          } else if (['FAILED', 'ERROR', 'CANCELED', 'CANCELLED'].includes(String(statusData.status).toUpperCase())) {
            clearInterval(pollInterval)
            setError(statusData.failure || 'Generation failed')
            setIsGenerating(false)
          }
        } catch (err) {
          console.error('Polling error:', err)
        }
      }, 3000)

      // Stop polling after 5 minutes
      setTimeout(() =&gt; {
        clearInterval(pollInterval)
        if (isGenerating) {
          setTaskStatus('Generation is taking longer than expected. Check your selected provider dashboard.')
          setIsGenerating(false)
        }
      }, 300000)

    } catch (err: any) {
      setError(err.message || 'Failed to start video generation')
      setIsGenerating(false)
    }
  }

  return (
    &lt;div className="min-h-screen bg-gradient-to-b from-slate-50 to-white"&gt;
      &lt;header className="bg-white shadow-sm border-b"&gt;
        &lt;div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4"&gt;
          &lt;div className="flex items-center justify-between"&gt;
            &lt;div className="flex items-center gap-3"&gt;
            &lt;Link href="/dashboard/providers" className="text-sm text-indigo-600 underline"&gt;Video Providers / BYOK&lt;/Link&gt;
            &lt;Link href="/" className="text-2xl font-bold text-indigo-60"&gt;
              🎬 AI Story Generator
            &lt;/Link&gt;
            &lt;/div&gt;
            &lt;Link 
              href="/" 
              className="text-sm text-gray-600 hover:text-gray-900"
            &gt;
              ← Back to Home
            &lt;/Link&gt;
          &lt;/div&gt;
        &lt;/div&gt;
      &lt;/header&gt;

      &lt;main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8"&gt;
        &lt;div className="grid grid-cols-1 lg:grid-cols-3 gap-8"&gt;
          
          {/* Left Column - Story Configuration */}
          &lt;div className="lg:col-span-2 space-y-6"&gt;
            
            {/* Story Basics */}
            &lt;div className="bg-white rounded-lg shadow p-6"&gt;
              &lt;h2 className="text-xl font-semibold mb-4"&gt;Story Details&lt;/h2&gt;
              
              &lt;div className="space-y-4"&gt;
                &lt;div&gt;
                  &lt;label className="block text-sm font-medium text-gray-700 mb-2"&gt;
                    Title
                  &lt;/label&gt;
                  &lt;input
                    type="text"
                    value={title}
                    onChange={(e) =&gt; setTitle(e.target.value)}
                    placeholder="Enter your story title"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  /&gt;
                &lt;/div&gt;

                &lt;div&gt;
                  &lt;label className="block text-sm font-medium text-gray-700 mb-2"&gt;
                    Genre
                  &lt;/label&gt;
                  &lt;div className="grid grid-cols-2 sm:grid-cols-5 gap-2"&gt;
                    {GENRES.map((g) =&gt; (
                      &lt;button
                        key={g.value}
                        onClick={() =&gt; setGenre(g.value)}
                        className={`px-3 py-2 rounded-md text-sm font-medium transition ${
                          genre === g.value
                            ? 'bg-indigo-600 text-white'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      &gt;
                        {g.emoji} {g.label}
                      &lt;/button&gt;
                    ))}
                  &lt;/div&gt;
                &lt;/div&gt;

                &lt;div&gt;
                  &lt;label className="block text-sm font-medium text-gray-700 mb-2"&gt;
                    Story Idea
                  &lt;/label&gt;
                  &lt;textarea
                    value={storyIdea}
                    onChange={(e) =&gt; setStoryIdea(e.target.value)}
                    placeholder="Describe your story idea..."
                    rows={4}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  /&gt;
                &lt;/div&gt;

                &lt;div&gt;
                  &lt;label className="block text-sm font-medium text-gray-700 mb-2"&gt;
                    Characters (optional)
                  &lt;/label&gt;
                  &lt;textarea
                    value={characters}
                    onChange={(e) =&gt; setCharacters(e.target.value)}
                    placeholder="List your main characters..."
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  /&gt;
                &lt;/div&gt;
              &lt;/div&gt;
            &lt;/div&gt;

            {/* Visual Settings */}
            &lt;div className="bg-white rounded-lg shadow p-6"&gt;
              &lt;h2 className="text-xl font-semibold mb-4"&gt;Visual Settings&lt;/h2&gt;
              
              &lt;div className="grid grid-cols-1 sm:grid-cols-3 gap-4"&gt;
                &lt;div&gt;
                  &lt;label className="block text-sm font-medium text-gray-700 mb-2"&gt;
                    Visual Style
                  &lt;/label&gt;
                  &lt;select
                    value={visualStyle}
                    onChange={(e) =&gt; setVisualStyle(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  &gt;
                    {VISUAL_STYLES.map((style) =&gt; (
                      &lt;option key={style} value={style}&gt;{style}&lt;/option&gt;
                    ))}
                  &lt;/select&gt;
                &lt;/div&gt;

                &lt;div&gt;
                  &lt;label className="block text-sm font-medium text-gray-700 mb-2"&gt;
                    Aspect Ratio
                  &lt;/label&gt;
                  &lt;select
                    value={aspectRatio}
                    onChange={(e) =&gt; setAspectRatio(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  &gt;
                    &lt;option value="16:9"&gt;16:9 (Landscape)&lt;/option&gt;
                    &lt;option value="9:16"&gt;9:16 (Portrait)&lt;/option&gt;
                    &lt;option value="1:1"&gt;1:1 (Square)&lt;/option&gt;
                  &lt;/select&gt;
                &lt;/div&gt;

                &lt;div&gt;
                  &lt;label className="block text-sm font-medium text-gray-700 mb-2"&gt;
                    Scene Count
                  &lt;/label&gt;
                  &lt;input
                    type="number"
                    min="1"
                    max="10"
                    value={sceneCount}
                    onChange={(e) =&gt; setSceneCount(Math.max(1, Math.min(10, parseInt(e.target.value) || 1)))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  /&gt;
                &lt;/div&gt;
              &lt;/div&gt;

              &lt;button
                onClick={generateStoryboard}
                className="mt-4 w-full sm:w-auto px-6 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition"
              &gt;
                Generate Storyboard
              &lt;/button&gt;
            &lt;/div&gt;

            {/* Storyboard Cards */}
            {storyboardCards.length &gt; 0 && (
              &lt;div className="bg-white rounded-lg shadow p-6"&gt;
                &lt;h2 className="text-xl font-semibold mb-4"&gt;Storyboard&lt;/h2&gt;
                &lt;div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"&gt;
                  {storyboardCards.map((card) =&gt; (
                    &lt;div
                      key={card.id}
                      className="border rounded-lg p-4 hover:shadow-md transition"
                    &gt;
                      &lt;div className="flex items-center justify-between mb-2"&gt;
                        &lt;span className="text-sm font-semibold text-indigo-600"&gt;
                          {card.title}
                        &lt;/span&gt;
                        &lt;span className={`text-xs px-2 py-1 rounded ${
                          card.status === 'completed' ? 'bg-green-100 text-green-800' :
                          card.status === 'generating' ? 'bg-yellow-100 text-yellow-800' :
                          card.status === 'failed' ? 'bg-red-100 text-red-800' :
                          'bg-gray-100 text-gray-800'
                        }`}&gt;
                          {card.status}
                        &lt;/span&gt;
                      &lt;/div&gt;
                      &lt;p className="text-sm text-gray-600"&gt;{card.description}&lt;/p&gt;
                    &lt;/div&gt;
                  ))}
                &lt;/div&gt;
              &lt;/div&gt;
            )}

            {/* Screenplay Panel */}
            {screenplay && (
              &lt;div className="bg-white rounded-lg shadow p-6"&gt;
                &lt;h2 className="text-xl font-semibold mb-4"&gt;Screenplay&lt;/h2&gt;
                &lt;pre className="bg-gray-50 p-4 rounded-md text-sm overflow-x-auto whitespace-pre-wrap"&gt;
                  {screenplay}
                &lt;/pre&gt;
              &lt;/div&gt;
            )}
          &lt;/div&gt;

          {/* Right Column - Generation & Preview */}
          &lt;div className="space-y-6"&gt;
            
            {/* Generate Video */}
            &lt;div className="bg-white rounded-lg shadow p-6"&gt;
              &lt;h2 className="text-xl font-semibold mb-4"&gt;Generate Video&lt;/h2&gt;
              
              &lt;button
                onClick={handleGenerateVideo}
                disabled={isGenerating || !storyIdea.trim()}
                className="w-full px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-md hover:from-indigo-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition font-semibold"
              &gt;
                {isGenerating ? '⏳ Generating...' : '🎥 Generate Video'}
              &lt;/button&gt;

              {error && (
                &lt;div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md"&gt;
                  &lt;p className="text-sm text-red-800"&gt;{error}&lt;/p&gt;
                &lt;/div&gt;
              )}

              {taskStatus && (
                &lt;div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-md"&gt;
                  &lt;p className="text-sm text-blue-800"&gt;{taskStatus}&lt;/p&gt;
                  {taskId && (
                    &lt;p className="text-xs text-blue-600 mt-1"&gt;Task ID: {taskId}&lt;/p&gt;
                  )}
                &lt;/div&gt;
              )}
            &lt;/div&gt;

            {/* Video Preview */}
            &lt;div className="bg-white rounded-lg shadow p-6"&gt;
              &lt;h2 className="text-xl font-semibold mb-4"&gt;Video Preview&lt;/h2&gt;
              
              {videoUrl ? (
                &lt;div className="aspect-video bg-black rounded-md overflow-hidden"&gt;
                  &lt;video
                    src={videoUrl}
                    controls
                    className="w-full h-full"
                  /&gt;
                &lt;/div&gt;
              ) : (
                &lt;div className="aspect-video bg-gray-100 rounded-md flex items-center justify-center"&gt;
                  &lt;div className="text-center text-gray-400"&gt;
                    &lt;p className="text-4xl mb-2"&gt;🎬&lt;/p&gt;
                    &lt;p className="text-sm"&gt;Your video will appear here&lt;/p&gt;
                  &lt;/div&gt;
                &lt;/div&gt;
              )}
            &lt;/div&gt;

            {/* Info Card */}
            &lt;div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4"&gt;
              &lt;h3 className="font-semibold text-indigo-900 mb-2"&gt;💡 Connect your video provider&lt;/h3&gt;
              &lt;p className="text-sm text-indigo-800 mb-2"&gt;
                Add your own supported video API key in Video Providers. The current adapter supports OpenAI-compatible video endpoints.
              &lt;/p&gt;
              &lt;a
                href="/dashboard/providers"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-indigo-600 hover:underline font-medium"
              &gt;
                Configure Video Provider →
              &lt;/a&gt;
            &lt;/div&gt;
          &lt;/div&gt;
        &lt;/div&gt;
      &lt;/main&gt;
    &lt;/div&gt;
  )
}
