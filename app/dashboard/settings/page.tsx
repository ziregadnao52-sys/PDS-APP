'use client'
import {useEffect,useState} from 'react'
import Link from 'next/link'
import BottomNav from '../bottom-nav'
const PREFS_KEY='storyforge-video-preferences-v1'
const GENERATED_KEY='storyforge-generated-videos-v1'
const UPLOAD_DB='storyforge-discover-db'
// Keep aligned with Discover's pureAiSamples catalog after its AI-only exclusions.
const CURATED={total:142,shortDrama:26,movies:115,series:1,aiStories:0}
type LibraryStats={total:number;shortDrama:number;movies:number;series:number;aiStories:number;generated:number;uploads:number;catalog:number}
const EMPTY_STATS:LibraryStats={...CURATED,generated:0,uploads:0,catalog:CURATED.total}
async function readConfirmedUploads():Promise<any[]>{
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(UPLOAD_DB,1)
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('uploads'))req.result.createObjectStore('uploads',{keyPath:'id'})}
  req.onsuccess=()=>{const db=req.result;if(!db.objectStoreNames.contains('uploads')){resolve([]);return}
   const get=db.transaction('uploads','readonly').objectStore('uploads').getAll()
   get.onsuccess=()=>resolve((get.result||[]).filter((v:any)=>v.aiConfirmed===true))
   get.onerror=()=>reject(get.error)
  }
  req.onerror=()=>reject(req.error)
 })
}
const topics=[
{q:'How do I create a story?',a:'Open Home and tap Create Story. Add a title, choose a genre, describe your idea and characters, then generate a storyboard. Continue to video generation when a supported provider is active.'},
{q:'How do I generate videos?',a:'Connect and activate a supported provider in Provider API Keys. In Creator or Movie Studio, enter your prompt, choose aspect ratio and clip duration, then start generation. Provider limits, availability and charges apply.'},
{q:'How do I connect an API key?',a:'Open Provider API Keys, choose a provider, paste its API key, run Test Connection when available, then Save Provider. Activate a supported provider before generating. Never share your key.'},
{q:'How do I manage episodes?',a:'Use Movie Studio to create a scene plan and generate scene clips sequentially. Completed clips appear in the scene timeline. The app does not yet combine every clip into one feature-length movie.'},
{q:'How do I download a finished movie?',a:'Open Discover, locate a completed video and use its video controls or open-link icon. Use Download from your browser video menu when supported. Movie Studio currently provides individual scene clips, not one stitched movie export.'}
]
export default function SettingsPage(){
 const [open,setOpen]=useState(-1),[question,setQuestion]=useState(''),[answer,setAnswer]=useState(''),[guidelinesOpen,setGuidelinesOpen]=useState(false)
 const [ratio,setRatio]=useState('16:9'),[quality,setQuality]=useState('720p'),[notifications,setNotifications]=useState(true),[prefsLoaded,setPrefsLoaded]=useState(false)
 useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem(PREFS_KEY)||'{}');if(['16:9','9:16','1:1'].includes(saved.ratio))setRatio(saved.ratio);if(['720p','1080p','4K'].includes(saved.quality))setQuality(saved.quality);if(typeof saved.notifications==='boolean')setNotifications(saved.notifications)}catch{}setPrefsLoaded(true)},[])
 useEffect(()=>{if(!prefsLoaded)return;try{localStorage.setItem(PREFS_KEY,JSON.stringify({ratio,quality,notifications}))}catch{}},[prefsLoaded,ratio,quality,notifications])
 useEffect(()=>{
  let active=true
  const loadStats=async()=>{
   try{
    const raw=JSON.parse(localStorage.getItem(GENERATED_KEY)||'[]')
    const generated=Array.isArray(raw)?raw.filter((v:any)=>v&&v.id&&v.videoUrl):[]
    const uploads=await readConfirmedUploads()
    const generatedIds=new Set(generated.map((v:any)=>String(v.id)))
    const uploadRows=uploads.filter((v:any)=>!generatedIds.has(String(v.id)))
    const shortDrama=CURATED.shortDrama+uploadRows.filter((v:any)=>v.kind==='Short Drama').length
    const movies=CURATED.movies+uploadRows.filter((v:any)=>v.kind==='Movie').length
    const series=CURATED.series+uploadRows.filter((v:any)=>v.kind==='Series').length
    const aiStories=CURATED.aiStories+generated.length+uploadRows.filter((v:any)=>v.kind==='AI Story').length
    const next:LibraryStats={catalog:CURATED.total,generated:generated.length,uploads:uploadRows.length,shortDrama,movies,series,aiStories,total:CURATED.total+generated.length+uploadRows.length}
    if(active){setStats(next);setStatsLoaded(true)}
   }catch{if(active){setStats(EMPTY_STATS);setStatsLoaded(true)}}
  }
  loadStats()
  const refresh=()=>loadStats()
  window.addEventListener('storage',refresh);window.addEventListener('focus',refresh)
  return()=>{active=false;window.removeEventListener('storage',refresh);window.removeEventListener('focus',refresh)}
 },[])
 function ask(){const q=question.toLowerCase();const found=topics.find(t=>q&&t.q.toLowerCase().split(' ').some(w=>w.length>3&&q.includes(w)));setAnswer(found?.a||'I can help with story creation, video generation, API key setup, episode planning, and downloading clips. Choose a help topic below for step-by-step guidance.')}
 return <main className="sf-shell"><header className="sf-topbar"><Link href="/dashboard" className="sf-brand"><span className="sf-brand-mark">S</span><span>STORYFORGE <i>SETTINGS</i></span></Link><span className="sf-top-label">CONTROL ROOM</span></header><div className="sf-content sf-settings-content"><section className="sf-page-intro"><span className="sf-kicker">MAKE IT YOURS</span><h1>Studio <em>settings.</em></h1><p>Your creative tools and studio preferences.</p></section>
 <section className="sf-settings-list">
 <button type="button" className="sf-setting-row" onClick={()=>setGuidelinesOpen(true)}><span className="sf-setting-icon">✧</span><span className="sf-setting-copy"><b>Community Guidelines</b><small>Safe, respectful and original storytelling.</small></span><span className="sf-setting-arrow">›</span></button>
 <Link href="/dashboard/providers" className="sf-setting-row"><span className="sf-setting-icon">⌘</span><span className="sf-setting-copy"><b>Provider API Keys</b><small>Connect your video generation services.</small></span><span className="sf-setting-action">OPEN ↗</span></Link>
 <button type="button" className="sf-setting-row" onClick={()=>document.getElementById('video-preferences')?.scrollIntoView({behavior:'smooth',block:'start'})}><span className="sf-setting-icon">▧</span><span className="sf-setting-copy"><b>Video Preferences</b><small>Set your default video format and quality.</small></span><span className="sf-setting-arrow">›</span></button>
 <button type="button" className="sf-setting-row" onClick={()=>document.getElementById('notification-preferences')?.scrollIntoView({behavior:'smooth',block:'center'})}><span className="sf-setting-icon">♢</span><span className="sf-setting-copy"><b>Notifications</b><small>Manage app notification preferences.</small></span><span className="sf-setting-arrow">›</span></button>
 </section>
 <section id="library-statistics" className="sf-section sf-preferences"><div className="sf-section-head"><div><span className="sf-kicker">DISCOVER LIBRARY</span><h2>Video statistics</h2></div><span className="sf-assistant-mark">▦</span></div><p className="sf-help-intro">Kabuuang bilang ng videos sa Discover, kasama ang curated catalog at mga AI video na ginawa o kinumpirma mong in-upload.</p><div className="sf-stats-grid"><div className="sf-stat-card sf-stat-featured"><small>ALL VIDEOS</small><strong>{statsLoaded?stats.total:'—'}</strong><span>Total sa Discover</span></div><div className="sf-stat-card"><small>SHORT DRAMA</small><strong>{statsLoaded?stats.shortDrama:'—'}</strong><span>Short drama videos</span></div><div className="sf-stat-card"><small>MOVIES</small><strong>{statsLoaded?stats.movies:'—'}</strong><span>Movie entries</span></div><div className="sf-stat-card"><small>SERIES</small><strong>{statsLoaded?stats.series:'—'}</strong><span>Series entries</span></div><div className="sf-stat-card"><small>AI STORIES</small><strong>{statsLoaded?stats.aiStories:'—'}</strong><span>Generated story videos</span></div><div className="sf-stat-card"><small>MY GENERATED</small><strong>{statsLoaded?stats.generated:'—'}</strong><span>Saved generated videos</span></div><div className="sf-stat-card"><small>MY UPLOADS</small><strong>{statsLoaded?stats.uploads:'—'}</strong><span>AI-confirmed uploads</span></div><div className="sf-stat-card"><small>CURATED CATALOG</small><strong>{statsLoaded?stats.catalog:'—'}</strong><span>Discover library entries</span></div></div><p className="sf-hint">Counts update when Settings loads or returns to focus. Only saved generated videos with a video URL and uploads marked AI-confirmed are included. Curated catalog count follows the Discover AI-only filter.</p></section>
 <section id="video-preferences" className="sf-section sf-preferences"><div className="sf-section-head"><div><span className="sf-kicker">PLAYBACK & CREATION</span><h2>Video preferences</h2></div></div><label>Default aspect ratio<select value={ratio} onChange={e=>setRatio(e.target.value)}><option>16:9</option><option>9:16</option><option>1:1</option></select></label><label>Preferred preview quality<select value={quality} onChange={e=>setQuality(e.target.value)}><option>720p</option><option>1080p</option><option>4K</option></select></label><label id="notification-preferences" className="sf-toggle-row">In-app notifications<input type="checkbox" checked={notifications} onChange={e=>setNotifications(e.target.checked)}/></label><p className="sf-hint">Preferences are local UI settings. Provider output options may override them.</p></section>
 <section className="sf-section sf-help"><div className="sf-section-head"><div><span className="sf-kicker">HERE WHEN YOU NEED IT</span><h2>AI Help Assistant</h2></div><span className="sf-assistant-mark">✦</span></div><p className="sf-help-intro">Ask how StoryForge works, or choose a help topic below.</p><div className="sf-ask-row"><input value={question} onChange={e=>setQuestion(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')ask()}} placeholder="Ask: how do I generate a video?"/><button onClick={ask}>ASK ↗</button></div>{answer&&<div className="sf-answer"><b>STORYFORGE ASSISTANT</b><p>{answer}</p></div>}<div className="sf-faq">{topics.map((t,i)=><div className="sf-faq-item" key={t.q}><button onClick={()=>setOpen(open===i?-1:i)}><span>{t.q}</span><span>{open===i?'−':'＋'}</span></button>{open===i&&<p>{t.a}</p>}</div>)}</div></section></div>{guidelinesOpen&&<div className="sf-player-backdrop" role="dialog" aria-modal="true" aria-label="Community Guidelines" onClick={()=>setGuidelinesOpen(false)}><div className="sf-player-panel" onClick={e=>e.stopPropagation()}><div className="sf-player-head"><div><span className="sf-kicker">STORYFORGE COMMUNITY</span><h2>Community Guidelines</h2></div><button type="button" onClick={()=>setGuidelinesOpen(false)} aria-label="Close guidelines">✕</button></div><p>Keep stories respectful, original, and appropriate for a broad audience. Do not upload content you do not have permission to use. Clearly label AI-generated work and respect other creators.</p><p>Do not share API keys or private information. Follow the terms and safety rules of each connected provider.</p><button type="button" className="sf-setting-action" onClick={()=>setGuidelinesOpen(false)}>GOT IT</button></div></div>}<BottomNav/></main>
}