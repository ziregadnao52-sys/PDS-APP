'use client'

import Link from 'next/link'
import BottomNav from './bottom-nav'

const trending = [
  { title: 'The Last Promise', genre: 'ROMANCE · 8 EPISODES', tag: 'TRENDING', art: 'poster-one', desc: 'One letter changes everything.' },
  { title: 'Midnight Academy', genre: 'MYSTERY · 12 EPISODES', tag: 'NEW SEASON', art: 'poster-two', desc: 'Secrets never stay buried.' },
  { title: 'Ashes of the Crown', genre: 'FANTASY · 6 EPISODES', tag: 'EDITOR’S PICK', art: 'poster-three', desc: 'A kingdom on the edge of dawn.' },
]

export default function Dashboard() {
  return <main className="sf-shell">
    <header className="sf-topbar"><Link href="/dashboard" className="sf-brand"><span className="sf-brand-mark">S</span><span>STORYFORGE <i>STUDIO</i></span></Link><Link href="/dashboard/settings" className="sf-avatar" aria-label="Settings">✦</Link></header>
    <div className="sf-content">
      <section className="sf-hero">
        <div className="sf-eyebrow"><span className="sf-live-dot"/> YOUR NEXT STORY STARTS HERE</div>
        <h1>Every story deserves<br/><em>the big screen.</em></h1>
        <p>Imagine it. Write it. Bring every scene to life.</p>
        <div className="sf-hero-actions"><Link href="/dashboard/create" className="sf-gold-btn">＋ Create Story <span>→</span></Link><Link href="/dashboard/movie" className="sf-ghost-btn">Open Movie Studio</Link></div>
        <div className="sf-hero-stamp">STORYFORGE ORIGINALS <b>✦</b></div>
      </section>
      <section className="sf-section"><div className="sf-section-head"><div><span className="sf-kicker">YOUR WORKSPACE</span><h2>Pick up where you left off</h2></div><Link href="/dashboard/discover">My library ↗</Link></div>
        <div className="sf-feature-grid"><Link href="/dashboard/create" className="sf-feature sf-create-card"><span className="sf-feature-icon">✧</span><b>Start a new story</b><small>Turn an idea into a cinematic experience.</small><span className="sf-feature-link">CREATE NOW ↗</span></Link><Link href="/dashboard/movie" className="sf-feature sf-movie-card"><span className="sf-feature-icon">▻</span><b>AI Video Generator</b><small>Generate scenes and build your episode.</small><span className="sf-feature-link">OPEN STUDIO ↗</span></Link></div>
      </section>
      <section className="sf-section"><div className="sf-section-head"><div><span className="sf-kicker">CURATED FOR YOU</span><h2>Trending short dramas</h2></div><Link href="/dashboard/discover">Explore all ↗</Link></div>
        <div className="sf-poster-row">{trending.map((item,i)=><article className="sf-poster-wrap" key={item.title}><div className={'sf-poster '+item.art}><span className="sf-poster-tag">{item.tag}</span><span className="sf-poster-number">0{i+1}</span><div className="sf-poster-copy"><small>{item.genre}</small><h3>{item.title}</h3><p>{item.desc}</p></div><span className="sf-play">▶</span></div></article>)}</div><p className="sf-disclaimer">Featured titles are sample showcase cards. Your generated videos appear in Discover after a successful render.</p>
      </section>
      <section className="sf-section sf-callout"><div><span className="sf-kicker">CREATOR TOOLS</span><h2>Your universe. Your stories.</h2><p>Manage your providers, tune video preferences, and get help whenever you need it.</p></div><Link href="/dashboard/settings">Explore settings ↗</Link></section>
    </div><BottomNav/>
  </main>
}
