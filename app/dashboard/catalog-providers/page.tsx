'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import BottomNav from '../bottom-nav'

type CatalogProvider = { id: string; name: string; keyLabel: string; detail: string; needsKey: boolean; keyUrl: string }
const PROVIDERS: CatalogProvider[] = [
  { id: 'youtube', name: 'YouTube Data API v3', keyLabel: 'API Key', detail: 'Public video search and metadata. Google Cloud quota applies.', needsKey: true, keyUrl: 'https://console.cloud.google.com/' },
  { id: 'dailymotion', name: 'Dailymotion', keyLabel: 'API credentials / access token', detail: 'Public video discovery subject to Dailymotion API access and limits.', needsKey: true, keyUrl: 'https://developers.dailymotion.com/' },
  { id: 'archive', name: 'Internet Archive', keyLabel: 'No API key required for public metadata', detail: 'Search public archive metadata; verify each item’s rights and playback availability.', needsKey: false, keyUrl: 'https://archive.org/developers/' },
  { id: 'peertube', name: 'PeerTube', keyLabel: 'Instance URL (no key for public videos)', detail: 'Public catalog access depends on the selected PeerTube instance.', needsKey: false, keyUrl: 'https://docs.joinpeertube.org/api-rest-reference.html' },
]
const STORAGE = 'zsa-catalog-provider-settings-v1'
const KEY_STORAGE = 'zsa-catalog-provider-session-key-v1'

type HealthItem = { id: 'archive' | 'peertube'; name: string; status: 'connected' | 'unavailable'; latencyMs: number | null; message: string }
type HealthReport = { checkedAt: string; providers: HealthItem[] }

async function vaultKey() {
  let raw = sessionStorage.getItem(KEY_STORAGE)
  if (!raw) {
    const bytes = crypto.getRandomValues(new Uint8Array(32))
    raw = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
    sessionStorage.setItem(KEY_STORAGE, raw)
  }
  const bytes = new Uint8Array(raw.match(/.{2}/g)!.map(x => parseInt(x, 16)))
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt'])
}
async function readSettings(): Promise<Record<string, string>> {
  const packedText = localStorage.getItem(STORAGE)
  if (!packedText || !sessionStorage.getItem(KEY_STORAGE)) return {}
  try {
    const packed = Uint8Array.from(atob(packedText), c => c.charCodeAt(0))
    const key = await vaultKey()
    const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: packed.slice(0, 12) }, key, packed.slice(12))
    return JSON.parse(new TextDecoder().decode(clear)) || {}
  } catch { return {} }
}
async function writeSettings(values: Record<string, string>) {
  const key = await vaultKey()
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(values)))
  const bytes = new Uint8Array(encrypted)
  const packed = new Uint8Array(iv.length + bytes.length)
  packed.set(iv); packed.set(bytes, iv.length)
  localStorage.setItem(STORAGE, btoa(String.fromCharCode(...packed)))
}

export default function CatalogProvidersPage() {
  const [selected, setSelected] = useState('archive')
  const [values, setValues] = useState<Record<string, string>>({})
  const [draft, setDraft] = useState('')
  const [status, setStatus] = useState('')
  const [loaded, setLoaded] = useState(false)
  const provider = PROVIDERS.find(p => p.id === selected) || PROVIDERS[0]
  const [health, setHealth] = useState<HealthReport | null>(null)
  const [checking, setChecking] = useState(false)
  const [healthError, setHealthError] = useState('')

  const checkHealth = useCallback(async (instance = values.peertube || 'https://peertube.tv') => {
    setChecking(true)
    setHealthError('')
    try {
      const response = await fetch(`/api/catalog/providers/health?instance=${encodeURIComponent(instance)}`, { cache: 'no-store' })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload?.error || 'Health check failed.')
      setHealth(payload)
    } catch (error) {
      setHealthError(error instanceof Error ? error.message : 'Could not check providers.')
    } finally {
      setChecking(false)
    }
  }, [values.peertube])

  useEffect(() => { readSettings().then(v => { setValues(v); setLoaded(true) }) }, [])
  useEffect(() => { if (loaded) void checkHealth() }, [loaded, checkHealth])
  useEffect(() => { setDraft(values[selected] || '') }, [selected, values])

  const save = async () => {
    const next = { ...values, [selected]: draft.trim() }
    if (provider.needsKey && !draft.trim()) { setStatus('Ilagay muna ang credentials ng provider.'); return }
    if (!provider.needsKey && selected === 'peertube' && draft.trim() && !/^https?:\/\//i.test(draft.trim())) { setStatus('Ilagay ang valid na PeerTube instance URL.'); return }
    await writeSettings(next)
    setValues(next)
    setStatus(provider.needsKey ? provider.name + ' credentials saved in this browser session.' : (draft.trim() ? provider.name + ' setting saved.' : provider.name + ' does not require an API key.'))
  }
  const remove = async () => {
    const next = { ...values }
    delete next[selected]
    await writeSettings(next)
    setValues(next); setDraft(''); setStatus(provider.name + ' credentials cleared.')
  }

  return <main className="sf-provider-page min-h-screen bg-slate-950 p-4 pb-24 text-white sm:p-8">
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex items-center justify-between gap-3">
        <div><p className="text-xs tracking-[.25em] text-amber-400">ZSA · SETTINGS</p><h1 className="mt-2 text-2xl font-bold">Catalog / Video Providers</h1><p className="mt-1 text-sm text-slate-400">Default providers: Internet Archive + PeerTube. Both are searched automatically in Discover title search and neither requires an API key for public videos.</p></div>
        <Link href="/dashboard" className="text-sm text-amber-300 underline">Back to Settings</Link>
      </header>
      <div className="flex flex-wrap gap-2"><span className="rounded-full border border-amber-400/40 bg-amber-950/40 px-3 py-1 text-xs text-amber-200">Default · Internet Archive</span><span className="rounded-full border border-amber-400/40 bg-amber-950/40 px-3 py-1 text-xs text-amber-200">Default · PeerTube</span></div><section className="space-y-4 rounded-xl border border-amber-500/30 bg-slate-900 p-5">
        <label className="block text-sm font-medium text-slate-200">Choose provider
          <select value={selected} onChange={e=>{setSelected(e.target.value);setStatus('')}} className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-white">
            {PROVIDERS.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <div className="rounded-lg bg-slate-800/70 p-3"><p className="font-semibold text-amber-300">{provider.name}</p><p className="mt-1 text-sm text-slate-300">{provider.detail}</p><a className="mt-2 inline-block text-sm text-amber-200 underline" href={provider.keyUrl} target="_blank" rel="noreferrer">Official developer page ↗</a></div>
        {provider.needsKey ? <label className="block text-sm font-medium text-slate-200">{provider.keyLabel}<input type="password" autoComplete="off" value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Paste provider credentials" className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-white" /></label> : <label className="block text-sm font-medium text-slate-200">{provider.keyLabel}{selected==='peertube'&&<input type="url" value={draft} onChange={e=>setDraft(e.target.value)} placeholder="https://your-instance.example" className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-white" />}</label>}
        <div className="flex flex-wrap gap-2"><button type="button" onClick={save} disabled={!loaded} className="rounded-lg bg-amber-500 px-4 py-2 font-semibold text-slate-950 disabled:opacity-50">Save Provider</button><button type="button" onClick={remove} disabled={!loaded} className="rounded-lg border border-slate-600 px-4 py-2 text-slate-200 disabled:opacity-50">Clear</button></div>
        {status&&<p role="status" className="text-sm text-amber-200">{status}</p>}
      </section>
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-xs tracking-[.2em] text-amber-400">LIVE CONNECTION TEST</p><h2 className="mt-1 font-semibold">Provider Reliability Dashboard</h2><p className="mt-1 text-xs text-slate-400">Checks each provider API directly. A successful check confirms API reachability, not that every video can play.</p></div>
          <button type="button" onClick={()=>void checkHealth()} disabled={checking||!loaded} className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50">{checking?'Checking…':'Check again ↻'}</button>
        </div>
        {healthError&&<p role="alert" className="mt-3 rounded-lg border border-rose-500/30 bg-rose-950/30 p-3 text-sm text-rose-200">{healthError}</p>}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {(['archive','peertube'] as const).map(id=>{
            const item=health?.providers.find(p=>p.id===id)
            return <div key={id} className="rounded-lg border border-slate-700 bg-slate-950/70 p-4">
              <div className="flex items-center justify-between gap-2"><h3 className="font-medium">{id==='archive'?'Internet Archive':'PeerTube'}</h3><span className={item?.status==='connected'?'text-emerald-300':item?.status==='unavailable'?'text-rose-300':'text-slate-400'}>{checking&&!item?'Checking…':item?.status==='connected'?'● Connected':item?.status==='unavailable'?'● Unavailable':'Not checked'}</span></div>
              <p className="mt-2 text-xs text-slate-400">{item?.message || 'Waiting for live API check.'}</p>
              {item?.latencyMs!==null&&item?.latencyMs!==undefined&&<p className="mt-2 text-xs text-slate-300">Response time: {item.latencyMs} ms</p>}
            </div>
          })}
        </div>
        <p className="mt-3 text-xs text-slate-500">Last checked: {health?.checkedAt?new Date(health.checkedAt).toLocaleString():'Not yet checked'}</p>
      </section>
      <p className="rounded-lg border border-amber-500/20 bg-amber-950/30 p-3 text-xs leading-5 text-amber-100">Internet Archive and PeerTube are enabled by default for title searches in Discover. Internet Archive results are included only when a playable video file is found; PeerTube results use the public instance unless an instance URL is configured. Public video availability, embedding, and rights depend on each source. Keep optional provider credentials private.</p>
    </div>
    <BottomNav />
  </main>
}
