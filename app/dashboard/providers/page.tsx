'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import BottomNav from '../bottom-nav'

type ProviderId = string
type Provider = { id: string; providerId: ProviderId; name: string; apiKey: string; active: boolean }
const STORAGE = 'storyforge-provider-vault-v1'
const KEY_STORAGE = 'storyforge-provider-vault-key-v1'
const CATALOG: { id: ProviderId; name: string; detail: string; supported: boolean }[] = [
  { id: 'runway', name: 'Runway', detail: 'Gen-4.5 video API', supported: true },
  { id: 'luma', name: 'Luma AI', detail: 'Dream Machine video API', supported: true },
  { id: 'fal', name: 'fal.ai', detail: 'Hosted video models / Wan', supported: true },
  { id: 'replicate', name: 'Replicate', detail: 'Seedance 2.6 video generation via Replicate API', supported: true },
  { id: 'kling', name: 'Kling AI', detail: 'AI video generation', supported: false },
  { id: 'pika', name: 'Pika', detail: 'AI video generation', supported: false },
  { id: 'hailuo', name: 'Hailuo AI', detail: 'MiniMax video generation', supported: false },
  { id: 'pixverse', name: 'PixVerse', detail: 'AI video generation', supported: false },
  { id: 'haiper', name: 'Haiper', detail: 'AI video generation', supported: false },
  { id: 'stability', name: 'Stability AI', detail: 'Stable video / media APIs', supported: false },
  { id: 'google-veo', name: 'Google Veo', detail: 'Vertex AI video generation', supported: false },
  { id: 'openai-sora', name: 'OpenAI Sora', detail: 'Video generation', supported: false },
  { id: 'adobe-firefly', name: 'Adobe Firefly', detail: 'Firefly video services', supported: false },
  { id: 'krea', name: 'Krea AI', detail: 'AI video and creative tools', supported: false },
  { id: 'leonardo', name: 'Leonardo AI', detail: 'Motion and video tools', supported: false },
  { id: 'invideo', name: 'InVideo AI', detail: 'AI video creation', supported: false },
  { id: 'kaiber', name: 'Kaiber', detail: 'AI video creation', supported: false },
  { id: 'genmo', name: 'Genmo', detail: 'AI video generation', supported: false },
  { id: 'vidu', name: 'Vidu', detail: 'AI video generation', supported: false },
  { id: 'hunyuan', name: 'Tencent HunyuanVideo', detail: 'Open video model ecosystem', supported: false },
  { id: 'wan', name: 'Alibaba Wan', detail: 'Wan video models', supported: false },
  { id: 'seedance', name: 'ByteDance Seedance', detail: 'AI video generation', supported: false },
  { id: 'minimax', name: 'MiniMax', detail: 'Video generation APIs', supported: false },
  { id: 'higgsfield', name: 'Higgsfield', detail: 'AI video creation', supported: false },
  { id: 'pollo', name: 'Pollo AI', detail: 'AI video generation', supported: false },
  { id: 'akool', name: 'AKOOL', detail: 'AI video and avatar tools', supported: false },
  { id: 'heygen', name: 'HeyGen', detail: 'Avatar and video APIs', supported: false },
  { id: 'synthesia', name: 'Synthesia', detail: 'AI avatar video', supported: false },
  { id: 'did', name: 'D-ID', detail: 'AI presenter video', supported: false },
  { id: 'deepbrain', name: 'DeepBrain AI', detail: 'AI avatar video', supported: false },
]

async function getVaultKey() {
  let raw = sessionStorage.getItem(KEY_STORAGE)
  if (!raw) {
    const bytes = crypto.getRandomValues(new Uint8Array(32))
    raw = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
    sessionStorage.setItem(KEY_STORAGE, raw)
  }
  const bytes = new Uint8Array(raw.match(/.{2}/g)!.map(x => parseInt(x, 16)))
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt'])
}
async function encryptProviders(items: Provider[]) {
  const key = await getVaultKey()
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(items)))
  const bytes = new Uint8Array(encrypted)
  const packed = new Uint8Array(iv.length + bytes.length); packed.set(iv); packed.set(bytes, iv.length)
  localStorage.setItem(STORAGE, btoa(String.fromCharCode(...packed)))
}
async function decryptProviders(): Promise<Provider[]> {
  const packedText = localStorage.getItem(STORAGE)
  if (!packedText || !sessionStorage.getItem(KEY_STORAGE)) return []
  try {
    const packed = Uint8Array.from(atob(packedText), c => c.charCodeAt(0))
    const key = await getVaultKey()
    const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: packed.slice(0, 12) }, key, packed.slice(12))
    const items = JSON.parse(new TextDecoder().decode(clear))
    return Array.isArray(items) ? items.filter((p: any) => p?.providerId && p?.apiKey) : []
  } catch { return [] }
}

export default function VideoProvidersPage() {
  const [providers, setProviders] = useState<Provider[]>([])
  const [providerId, setProviderId] = useState<ProviderId>('runway')
  const [apiKey, setApiKey] = useState('')
  const [activeId, setActiveId] = useState('')
  const [status, setStatus] = useState('')
  const [testing, setTesting] = useState(false)

  useEffect(() => { decryptProviders().then(items => { setProviders(items); setActiveId(items.find(p => p.active)?.id || '') }) }, [])
  const selected = CATALOG.find(p => p.id === providerId) || CATALOG[0]
  const save = async () => {
    if (!apiKey.trim()) { setStatus('Ilagay muna ang API key.'); return }
    const existing = providers.find(p => p.providerId === providerId)
    const item: Provider = { id: existing?.id || crypto.randomUUID(), providerId, name: selected.name, apiKey: apiKey.trim(), active: selected.supported && (existing?.active ?? providers.length === 0) }
    const next = [...providers.filter(p => p.providerId !== providerId), item]
    await encryptProviders(next); setProviders(next); if (item.active) setActiveId(item.id)
    setApiKey(''); setStatus(selected.supported ? `${selected.name} saved. Maaari mo na itong i-activate.` : `${selected.name} key saved. Hindi pa available ang generation adapter nito; hindi pa ito magagamit sa pag-render.`)
  }
  const test = async () => {
    if (!selected.supported) { setStatus(`${selected.name}: hindi pa available ang built-in connection test.`); return }
    if (!apiKey.trim()) { setStatus('Ilagay muna ang API key.'); return }
    setTesting(true); setStatus('')
    try {
      const response = await fetch('/api/providers/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ providerId, apiKey }) })
      const result = await response.json().catch(() => ({}))
      setStatus(result.ok ? (result.message || 'Connection successful.') : (result.message || `Test failed (HTTP ${response.status}).`))
    } catch { setStatus('Hindi maabot ang provider test service. Subukan ulit.') } finally { setTesting(false) }
  }
  const activate = async (id: string) => {
    const target = providers.find(p => p.id === id)
    if (!target || !CATALOG.find(p => p.id === target.providerId)?.supported) { setStatus('Hindi pa supported ang generation adapter ng provider na ito.'); return }
    const next = providers.map(p => ({ ...p, active: p.id === id }))
    await encryptProviders(next); setProviders(next); setActiveId(id); setStatus(`${target.name} is now active.`)
  }
  const remove = async (id: string) => {
    const next = providers.filter(p => p.id !== id)
    await encryptProviders(next); setProviders(next)
    if (activeId === id) setActiveId('')
  }
  return <main className="sf-provider-page min-h-screen bg-slate-50 p-4 pb-24 sm:p-8">
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex items-center justify-between gap-3"><div><h1 className="text-2xl font-bold text-slate-900">Video Generation Providers</h1><p className="text-sm text-slate-600">30 provider choices · Add using provider name and API key</p></div><Link href="/dashboard" className="text-indigo-600 underline">Back to Studio</Link></header>
      <section className="rounded-xl border bg-white p-5 shadow-sm space-y-4">
        <h2 className="text-lg font-semibold">Add provider</h2>
        <label className="block text-sm font-medium">Provider Name
          <select value={providerId} onChange={e=>{setProviderId(e.target.value);setStatus('')}} className="mt-1 w-full rounded border p-3">
            {CATALOG.map(p=><option key={p.id} value={p.id}>{p.name} — {p.supported ? 'Generation adapter ready' : 'Key storage only · adapter pending'}</option>)}
          </select>
        </label>
        <p className="text-xs text-slate-500">{selected.detail}. {selected.supported ? 'May built-in generation adapter.' : 'Mase-save ang key, pero hindi pa nito kayang mag-generate hangga’t hindi naidaragdag ang provider-specific API adapter.'}</p>
        <label className="block text-sm font-medium">API Key<input type="password" autoComplete="off" value={apiKey} onChange={e=>setApiKey(e.target.value)} placeholder={`Paste your ${selected.name} API key`} className="mt-1 w-full rounded border p-3" /></label>
        <div className="flex flex-wrap gap-2"><button onClick={test} disabled={testing || !apiKey.trim() || !selected.supported} className="rounded bg-slate-800 px-4 py-2 text-white disabled:opacity-50">{testing?'Testing…':'Test Connection'}</button><button onClick={save} disabled={!apiKey.trim()} className="rounded bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-50">Save Provider</button></div>
        {status && <p role="status" className="text-sm text-slate-700">{status}</p>}
      </section>
      <section className="rounded-xl border bg-white p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Saved providers</h2><span className="text-xs text-slate-500">{providers.length} saved</span></div>
        {providers.length===0 && <p className="text-sm text-slate-600">Wala pang saved provider sa browser na ito.</p>}
        {providers.map(p=>{const meta=CATALOG.find(c=>c.id===p.providerId);return <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"><div><p className="font-semibold">{p.name}</p><p className="text-xs text-slate-500">{p.active?'Active':meta?.supported?'Inactive':'Adapter pending'} · API key encrypted in this browser session</p></div><div className="flex gap-2"><button onClick={()=>activate(p.id)} disabled={!meta?.supported} className="rounded border px-3 py-1 text-sm disabled:opacity-40">{p.active?'Active':'Set active'}</button><button onClick={()=>remove(p.id)} className="rounded border border-red-300 px-3 py-1 text-sm text-red-700">Delete</button></div></div>})}
      </section>
      <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">Security: keys are encrypted in this browser, but the encryption key is held only for the current tab session. Do not use a shared device. API keys are sent through the app server to the selected provider. Provider usage may be billed; this app does not make generation free or unlimited. Never share your API key in chat.</p>
    </div>
    <BottomNav />
  </main>
}
