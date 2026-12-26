'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

type Provider = { id: string; name: string; apiKey: string; model: string; endpoint: string; active: boolean }
const STORAGE = 'storyforge-provider-vault-v1'
const KEY_STORAGE = 'storyforge-provider-vault-key-v1'
const defaults = [
  { name: 'Runway', endpoint: 'https://api.dev.runwayml.com' },
  { name: 'fal.ai', endpoint: 'https://fal.run' },
  { name: 'Replicate', endpoint: 'https://api.replicate.com' },
  { name: 'Luma', endpoint: 'https://api.lumalabs.ai' },
  { name: 'Custom / OpenAI-compatible', endpoint: 'https://your-provider.example' },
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
    return JSON.parse(new TextDecoder().decode(clear))
  } catch { return [] }
}

export default function VideoProvidersPage() {
  const [providers, setProviders] = useState<Provider[]>([])
  const [name, setName] = useState('Runway')
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState('')
  const [endpoint, setEndpoint] = useState(defaults[0].endpoint)
  const [activeId, setActiveId] = useState('')
  const [status, setStatus] = useState('')
  const [models, setModels] = useState<string[]>([])
  const [testing, setTesting] = useState(false)

  useEffect(() => { decryptProviders().then(items => { setProviders(items); setActiveId(items.find(p => p.active)?.id || '') }) }, [])
  const save = async () => {
    if (!name.trim() || !apiKey.trim() || !model.trim() || !endpoint.trim()) { setStatus('Complete all provider fields first.'); return }
    const item: Provider = { id: crypto.randomUUID(), name: name.trim(), apiKey: apiKey.trim(), model: model.trim(), endpoint: endpoint.trim(), active: providers.length === 0 }
    const next = [...providers, item]
    await encryptProviders(next); setProviders(next); if (item.active) setActiveId(item.id)
    setApiKey(''); setModel(''); setStatus('Provider saved in this browser session vault.')
  }
  const test = async () => {
    setTesting(true); setStatus('')
    try {
      const response = await fetch('/api/providers/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ apiKey, endpoint }) })
      const result = await response.json()
      setModels(result.models || [])
      setStatus(result.message || 'Connection test finished.')
      if (result.models?.length && !model) setModel(result.models[0])
    } catch { setStatus('Connection test failed.') } finally { setTesting(false) }
  }
  const activate = async (id: string) => {
    const next = providers.map(p => ({ ...p, active: p.id === id }))
    await encryptProviders(next); setProviders(next); setActiveId(id)
  }
  const remove = async (id: string) => {
    const next = providers.filter(p => p.id !== id)
    await encryptProviders(next); setProviders(next)
    if (activeId === id) { setActiveId(''); }
  }
  return <main className="min-h-screen bg-slate-50 p-4 sm:p-8">
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex items-center justify-between"><div><h1 className="text-2xl font-bold text-slate-900">Video Generation Providers</h1><p className="text-sm text-slate-600">Bring your own API key (BYOK)</p></div><Link href="/dashboard" className="text-indigo-600 underline">Back to Studio</Link></header>
      <section className="rounded-xl border bg-white p-5 shadow-sm space-y-4">
        <h2 className="text-lg font-semibold">Add provider</h2>
        <label className="block text-sm font-medium">Provider Name<select className="mt-1 w-full rounded border p-2" value={name} onChange={e => { setName(e.target.value); const d=defaults.find(x=>x.name===e.target.value); if(d)setEndpoint(d.endpoint) }}>{defaults.map(d=><option key={d.name}>{d.name}</option>)}</select></label>
        <label className="block text-sm font-medium">API Key<input type="password" autoComplete="off" value={apiKey} onChange={e=>setApiKey(e.target.value)} placeholder="Paste your provider API key" className="mt-1 w-full rounded border p-2" /></label>
        <label className="block text-sm font-medium">API Endpoint<input value={endpoint} onChange={e=>setEndpoint(e.target.value)} className="mt-1 w-full rounded border p-2" placeholder="https://api.provider.com" /></label>
        <div className="flex flex-wrap gap-2"><button onClick={test} disabled={testing || !apiKey || !endpoint} className="rounded bg-slate-800 px-4 py-2 text-white disabled:opacity-50">{testing?'Testing…':'Test Connection & Auto-detect Models'}</button></div>
        <label className="block text-sm font-medium">Model Name<input list="video-model-list" value={model} onChange={e=>setModel(e.target.value)} placeholder="Choose detected model or enter model ID" className="mt-1 w-full rounded border p-2" /><datalist id="video-model-list">{models.map(m=><option key={m} value={m}/>)}</datalist></label>
        {models.length>0 && <p className="text-xs text-slate-600">Detected {models.length} model(s). Only models returned by a compatible /v1/models endpoint are listed.</p>}
        <button onClick={save} className="rounded bg-indigo-600 px-4 py-2 font-semibold text-white">Save Provider</button>
        {status && <p role="status" className="text-sm text-slate-700">{status}</p>}
      </section>
      <section className="rounded-xl border bg-white p-5 shadow-sm space-y-3">
        <h2 className="text-lg font-semibold">Saved providers</h2>
        {providers.length===0 && <p className="text-sm text-slate-600">No providers saved in this browser session.</p>}
        {providers.map(p=><div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"><div><p className="font-semibold">{p.name} · {p.model}</p><p className="text-xs text-slate-500">{p.endpoint}</p><p className="text-xs">{p.active?'Active':'Inactive'} · API key encrypted locally</p></div><div className="flex gap-2"><button onClick={()=>activate(p.id)} className="rounded border px-3 py-1 text-sm">{p.active?'Default':'Set default'}</button><button onClick={()=>remove(p.id)} className="rounded border border-red-300 px-3 py-1 text-sm text-red-700">Delete</button></div></div>)}
      </section>
      <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">Security note: this first version encrypts keys in this browser using AES-GCM. The encryption key stays in the current tab session, so providers must be added again after the tab session ends. This is not account-synced server storage; do not use a shared/public device. API keys are sent only to the provider test route when you test them.</p>
    </div>
  </main>
}
