'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

const PROFILE_KEY = 'storyforge-local-profile-v1'
const SESSION_KEY = 'storyforge-auth-session-v1'

export default function WelcomePage() {
  const router = useRouter()
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')

  function continueAsGuest() {
    setStarting(true)
    setError('')
    try {
      const existing = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null')
      const profile = existing?.mode === 'guest'
        ? { ...existing, lastActiveAt: new Date().toISOString() }
        : { id: 'guest-' + (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Date.now()), mode: 'guest', displayName: 'Guest Creator', createdAt: new Date().toISOString(), lastActiveAt: new Date().toISOString() }
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
      localStorage.setItem(SESSION_KEY, JSON.stringify({ mode: 'guest', profileId: profile.id, startedAt: new Date().toISOString() }))
      router.replace('/dashboard')
    } catch {
      setStarting(false)
      setError('Local storage is unavailable. Please enable site storage in your browser and try again.')
    }
  }

  return <main className="sf-welcome">
    <div className="sf-welcome-grain" aria-hidden="true" />
    <header className="sf-welcome-brand"><span className="sf-brand-mark"><img src="/zsa-logo.svg" alt="ZSA logo"/></span><span>ZSA <i>STUDIO</i></span></header>
    <section className="sf-welcome-content">
      <span className="sf-kicker">YOUR CREATIVE WORLD AWAITS</span>
      <div className="sf-welcome-emblem" aria-hidden="true"><span>✦</span><i/><b/></div>
      <p className="sf-welcome-overline">IMAGINE · CREATE · PREMIERE</p>
      <h1>Every great story<br/>starts with <em>you.</em></h1>
      <p className="sf-welcome-copy">Create cinematic stories, explore AI films, and build your own creative universe with ZSA.</p>
      <div className="sf-welcome-actions">
        <button className="sf-gold-btn sf-welcome-primary" type="button" onClick={continueAsGuest} disabled={starting}>{starting ? 'OPENING YOUR STUDIO…' : 'Continue as Guest'} <span>→</span></button>
        <button className="sf-ghost-btn sf-welcome-login" type="button" onClick={()=>router.push('/login')}>Log In <span>↗</span></button>
      </div>
      {error && <p className="sf-welcome-error" role="alert">{error}</p>}
      <p className="sf-welcome-footnote">No account needed to start. Guest work is saved on this device.</p>
    </section>
    <footer className="sf-welcome-footer"><span>ZSA ORIGINALS</span><span>✦</span><span>CREATE YOUR NEXT CHAPTER</span></footer>
  </main>
}
