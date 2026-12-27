'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

type ProviderId = 'runway' | 'luma' | 'fal'
type Provider = { id: string; providerId: ProviderId; name: string; apiKey: string; active: boolean }
const STORAGE = 'storyforge-provider-vault-v1'
const KEY_STORAGE = 'storyforge-provider-vault-key-v1'
const CATALOG: { id: ProviderId; name: string; detail: string }[] = [
  { id: 'runway', name: 'Runway', detail: 'Runway Gen-4.5 video API' },
  { id: 'luma', name: 'Luma AI', detail: 'Luma Ray 3.2 video API' },
  { id: 'fal', name: 'fal.ai', detail: 'fal hosted Wan 3.0 text-to-video' },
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
  const selected = CATALOG.find(p => p.id === providerId)!
  const save = async () => {
    if (!apiKey.trim()) { setStatus('Ilagay muna ang API key.'); return }
    const existing = providers.find(p => p.providerId === providerId)
    const item: Provider = { id: existing?.id || crypto.randomUUID(), providerId, name: selected.name, apiKey: apiKey.trim(), active: existing?.active ?? providers.length === 0 }
    const next = [...providers.filter(p => p.providerId !== providerId), item]
    await encryptProviders(next); setProviders(next); if (item.active) setActiveId(item.id)
    setApiKey(''); setStatus(`${selected.name} saved. Maaari mo na itong i-activate.`)
  }
  const test = async () => {
    if (!apiKey.trim()) { setStatus('Ilagay muna ang API key.'); return }
    setTesting(true); setStatus('')
    try {
      const response = await fetch('/api/providers/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ providerId, apiKey }) })
      const result = await response.json().catch(() => ({}))
      setStatus(result.ok ? (result.message || 'Connection successful.') : (result.message || `Test failed (HTTP ${response.status}).`))
    } catch { setStatus('Hindi maabot ang provider test service. Subukan ulit.') } finally { setTesting(false) }
  }
  const activate = async (id: string) => {
    const next = providers.map(p => ({ ...p, active: p.id === id }))
    await encryptProviders(next); setProviders(next); setActiveId(id)
  }
  const remove = async (id: string) => {
    const next = providers.filter(p => p.id !== id)
    await encryptProviders(next); setProviders(next)
    if (activeId === id) setActiveId('')
  }
  return <main className="min-h-screen bg-slate-50 p-4 sm:p-8">
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex items-center justify-between"><div><h1 className="text-2xl font-bold text-slate-900">Video Generation Providers</h1><p className="text-sm text-slate-600">Connect using provider name and API key only</p></div><Link href="/dashboard" className="text-indigo-600 underline">Back to Studio</Link></header>
      <section className="rounded-xl border bg-white p-5 shadow-sm space-y-4">
        <h2 className="text-lg font-semibold">Add provider</h2>
        <label className="block text-sm font-medium">Provider Name
          <select value={providerId} onChange={e=>setProviderId(e.target.value as ProviderId)} className="mt-1 w-full rounded border p-3">
            {CATALOG.map(p=><option key={p.id} value={p.id}>{p.name} — {p.detail}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium">API Key<input type="password" autoComplete="off" value={apiKey} onChange={e=>setApiKey(e.target.value)} placeholder={`Paste your ${selected.name} API key`} className="mt-1 w-full rounded border p-3" /></label>
        <div className="flex flex-wrap gap-2"><button onClick={test} disabled={testing || !apiKey.trim()} className="rounded bg-slate-800 px-4 py-2 text-white disabled:opacity-50">{testing?'Testing…':'Test Connection'}</button><button onClick={save} disabled={!apiKey.trim()} className="rounded bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-50">Save Provider</button></div>
        {status && <p role="status" className="text-sm text-slate-700">{status}</p>}
      </section>
      <section className="rounded-xl border bg-white p-5 shadow-sm space-y-3">
        <h2 className="text-lg font-semibold">Saved providers</h2>
        {providers.length===0 && <p className="text-sm text-slate-600">Wala pang saved provider sa browser na ito.</p>}
        {providers.map(p=><div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"><div><p className="font-semibold">{p.name}</p><p className="text-xs text-slate-500">{p.active?'Active':'Inactive'} · API key encrypted in this browser session</p></div><div className="flex gap-2"><button onClick={()=>activate(p.id)} className="rounded border px-3 py-1 text-sm">{p.active?'Active':'Set active'}</button><button onClick={()=>remove(p.id)} className="rounded border border-red-300 px-3 py-1 text-sm text-red-700">Delete</button></div></div>)}
      </section>
      <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">Security: keys are encrypted in this browser, but the encryption key is held only for the current tab session. Do not use a shared device. API keys are sent through the app server to the selected provider. Provider usage may be billed by that provider; this app does not make generation free or unlimited. Never share your API key in chat.</p>
    </div>
  </main>
}
