'use client'

import Link from 'next/link'
import BottomNav from './bottom-nav'

const trending = [
  { title: 'The Prompter', genre: 'SCI-FI · AI SHORT FILM', tag: 'FEATURED', poster: 'https://i.ytimg.com/vi/_MhKwYjkWFc/hqdefault.jpg', desc: 'A psychological sci-fi film created with generative AI.' },
  { title: 'The Last Light', genre: 'ADVENTURE · AI SHORT FILM', tag: 'FEATURED', poster: 'https://i.ytimg.com/vi/Xo_44VjyyZk/hqdefault.jpg', desc: 'A cinematic AI-generated short film.' },
  { title: 'One More Minute', genre: 'ANIMATION · AI SHORT FILM', tag: 'FEATURED', poster: 'https://i.ytimg.com/vi/8icJ67IsXnc/hqdefault.jpg', desc: 'An AI-generated stop-motion-style animated short.' },
]

export default function Dashboard() {
  return <main className="sf-shell">
    <header className="sf-topbar"><Link href="/dashboard" className="sf-brand"><span className="sf-brand-mark"><img src="/zsa-logo.svg" alt="ZSA logo"/></span><span>ZSA <i>STUDIO</i></span></Link><Link href="/dashboard/settings" className="sf-avatar" aria-label="Settings">✦</Link></header>
    <div className="sf-content">
      <section className="sf-hero">
        <div className="sf-eyebrow"><span className="sf-live-dot"/> YOUR CINEMA, YOUR STORIES</div>
        <h1>Stories that feel<br/><em>like the big screen.</em></h1>
        <p>Explore films, discover short dramas, and create your next original.</p>
        <div className="sf-hero-actions"><Link href="/dashboard/create" className="sf-gold-btn">＋ Create Story <span>→</span></Link><Link href="/dashboard/movie" className="sf-ghost-btn">Open Movie Studio</Link></div>
        <div className="sf-hero-stamp">ZSA ORIGINALS <b>✦</b></div>
      </section>
      <section className="sf-section"><div className="sf-section-head"><div><span className="sf-kicker">YOUR WORKSPACE</span><h2>Pick up where you left off</h2></div><Link href="/dashboard/discover">My library ↗</Link></div>
        <div className="sf-feature-grid"><Link href="/dashboard/create" className="sf-feature sf-create-card"><span className="sf-feature-icon">✧</span><b>Start a new story</b><small>Turn an idea into a cinematic experience.</small><span className="sf-feature-link">CREATE NOW ↗</span></Link><Link href="/dashboard/movie" className="sf-feature sf-movie-card"><span className="sf-feature-icon">▻</span><b>AI Video Generator</b><small>Generate scenes and build your episode.</small><span className="sf-feature-link">OPEN STUDIO ↗</span></Link></div>
      </section>
      <section className="sf-section"><div className="sf-section-head"><div><span className="sf-kicker">CURATED FOR YOU</span><h2>Featured AI short films</h2></div><Link href="/dashboard/discover">Explore all ↗</Link></div>
        <div className="sf-poster-row">{trending.map(item=><Link href="/dashboard/discover" className="sf-poster-wrap" key={item.title} aria-label={'Open Discover to watch '+item.title}><div className="sf-poster" style={{backgroundImage:'linear-gradient(0deg,rgba(0,0,0,.94),rgba(0,0,0,.08) 75%),url("'+item.poster+'")'}}><span className="sf-poster-tag">{item.tag}</span><div className="sf-poster-copy"><small>{item.genre}</small><h3>{item.title}</h3><p>{item.desc}</p></div><span className="sf-play">▶</span></div></Link>)}</div><p className="sf-disclaimer">Tap a poster to open Discover, then select a film to play it from its video source.</p>
      </section>
      <section className="sf-section sf-callout"><div><span className="sf-kicker">CREATOR TOOLS</span><h2>Your universe. Your stories.</h2><p>Manage your providers, tune video preferences, and get help whenever you need it.</p></div><Link href="/dashboard/settings">Explore settings ↗</Link></section>
    </div><BottomNav/>
  </main>
}
