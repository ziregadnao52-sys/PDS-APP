'use client'
import {useEffect,useState} from 'react'
import Link from 'next/link'
import BottomNav from '../bottom-nav'
const PREFS_KEY='storyforge-video-preferences-v1'
const GENERATED_KEY='storyforge-generated-videos-v1'
const UPLOAD_DB='storyforge-discover-db'
// Keep aligned with Discover's pureAiSamples catalog after its AI-only exclusions.
const CURATED={total:122,shortDrama:26,movies:95,series:1}
type LibraryStats={total:number;shortDrama:number;movies:number;series:number;aiGenerated:number;uploads:number}
const EMPTY_STATS:LibraryStats={...CURATED,aiGenerated:CURATED.total,uploads:0}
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
 const [open,setOpen]=useState(-1),[question,setQuestion]=useState(''),[answer,setAnswer]=useState(''),[guidelinesOpen,setGuidelinesOpen]=useState(false),[libraryOpen,setLibraryOpen]=useState(false),[appLanguage,setAppLanguage]=useState('auto')
 const [ratio,setRatio]=useState('16:9'),[quality,setQuality]=useState('720p'),[notifications,setNotifications]=useState(true),[prefsLoaded,setPrefsLoaded]=useState(false)
 const [stats,setStats]=useState<LibraryStats>(EMPTY_STATS),[statsLoaded,setStatsLoaded]=useState(false)
 useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem(PREFS_KEY)||'{}');setAppLanguage(saved.language||'auto');if(['16:9','9:16','1:1'].includes(saved.ratio))setRatio(saved.ratio);if(['720p','1080p','4K'].includes(saved.quality))setQuality(saved.quality);if(typeof saved.notifications==='boolean')setNotifications(saved.notifications)}catch{}setPrefsLoaded(true)},[])
 useEffect(()=>{if(!prefsLoaded)return;try{localStorage.setItem(PREFS_KEY,JSON.stringify({ratio,quality,notifications,language:appLanguage}))}catch{}},[prefsLoaded,ratio,quality,notifications,appLanguage])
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
    const aiGenerated=CURATED.total+generated.length+uploadRows.length
    const next:LibraryStats={uploads:uploadRows.length,shortDrama:shortDrama+generated.length,movies,series,aiGenerated,total:CURATED.total+generated.length+uploadRows.length}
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
 <button type="button" className="sf-setting-row" aria-expanded={libraryOpen} aria-controls="library-statistics" onClick={()=>setLibraryOpen(v=>!v)}><span className="sf-setting-icon">▦</span><span className="sf-setting-copy"><b>Library Data</b><small>View your complete library statistics.</small></span><span className="sf-setting-arrow">{libraryOpen?'−':'›'}</span></button>
 <button type="button" className="sf-setting-row sf-community-preview" onClick={()=>setGuidelinesOpen(true)} aria-label="Open Community Guidelines"><span className="sf-community-bubble"><b>✧</b><small>Be kind.<br/>Create freely.</small></span><span className="sf-setting-copy"><b>Community Guidelines</b><small>Tap to read our community standards.</small></span><span className="sf-setting-arrow">↗</span></button>
 <section className="sf-section sf-preferences sf-language-section"><div className="sf-section-head"><div><span className="sf-kicker">PERSONALIZATION</span><h2>Language</h2></div><span className="sf-assistant-mark">文</span></div><label>App Language<select value={appLanguage} onChange={e=>setAppLanguage(e.target.value)}><option value="auto">Auto Detect</option><option value="en">English</option><option value="tl">Tagalog</option><option value="ja">日本語 · Japanese</option><option value="ko">한국어 · Korean</option><option value="zh">中文 · Chinese</option><option value="es">Español · Spanish</option><option value="fr">Français · French</option><option value="de">Deutsch · German</option><option value="ar">العربية · Arabic</option><option value="hi">हिन्दी · Hindi</option><option value="id">Bahasa Indonesia</option><option value="vi">Tiếng Việt</option><option value="th">ไทย · Thai</option><option value="pt">Português · Portuguese</option><option value="it">Italiano · Italian</option><option value="ru">Русский · Russian</option><option value="tr">Türkçe · Turkish</option><option value="ms">Bahasa Melayu · Malay</option><option value="nl">Nederlands · Dutch</option><option value="pl">Polski · Polish</option><option value="bn">বাংলা · Bengali</option><option value="ur">اردو · Urdu</option><option value="ta">தமிழ் · Tamil</option><option value="sv">Svenska · Swedish</option><option value="fil">Filipino</option></select></label><p className="sf-hint">Your preference is saved on this device. English and Tagalog interface labels are currently localized; other selections are saved for future language coverage.</p></section>
 <Link href="/dashboard/providers" className="sf-setting-row"><span className="sf-setting-icon">⌘</span><span className="sf-setting-copy"><b>Provider API Keys</b><small>Connect your video generation services.</small></span><span className="sf-setting-action">OPEN ↗</span></Link>
 <button type="button" className="sf-setting-row" onClick={()=>document.getElementById('video-preferences')?.scrollIntoView({behavior:'smooth',block:'start'})}><span className="sf-setting-icon">▧</span><span className="sf-setting-copy"><b>Video Preferences</b><small>Set your default video format and quality.</small></span><span className="sf-setting-arrow">›</span></button>
 <button type="button" className="sf-setting-row" onClick={()=>document.getElementById('notification-preferences')?.scrollIntoView({behavior:'smooth',block:'center'})}><span className="sf-setting-icon">♢</span><span className="sf-setting-copy"><b>Notifications</b><small>Manage app notification preferences.</small></span><span className="sf-setting-arrow">›</span></button>
 </section>
 {libraryOpen&& <section id="library-statistics" aria-label="Library statistics"  className="sf-section sf-preferences sf-library-details"><div className="sf-section-head"><div><span className="sf-kicker">YOUR STORYFORGE LIBRARY</span><h2>Library Data</h2></div><span className="sf-assistant-mark">▦</span></div><p className="sf-help-intro">A summary of videos in your library. Counts include the curated Discover collection, saved generated videos, and AI-confirmed user uploads.</p><div className="sf-stats-grid"><div className="sf-stat-card sf-stat-featured"><small>TOTAL VIDEOS</small><strong>{statsLoaded?stats.total:'—'}</strong><span>All library videos</span></div><div className="sf-stat-card"><small>TOTAL SHORT DRAMAS</small><strong>{statsLoaded?stats.shortDrama:'—'}</strong><span>Short drama videos</span></div><div className="sf-stat-card"><small>TOTAL MOVIES</small><strong>{statsLoaded?stats.movies:'—'}</strong><span>Movie entries</span></div><div className="sf-stat-card"><small>TOTAL SERIES</small><strong>{statsLoaded?stats.series:'—'}</strong><span>Series entries</span></div><div className="sf-stat-card"><small>TOTAL AI-GENERATED VIDEOS</small><strong>{statsLoaded?stats.aiGenerated:'—'}</strong><span>AI-generated library videos</span></div><div className="sf-stat-card"><small>TOTAL USER UPLOADS</small><strong>{statsLoaded?stats.uploads:'—'}</strong><span>AI-confirmed uploads</span></div></div><p className="sf-hint">Counts refresh when Settings loads or returns to focus. User uploads are counted only after AI confirmation.</p></section>}
 <section id="video-preferences" className="sf-section sf-preferences"><div className="sf-section-head"><div><span className="sf-kicker">PLAYBACK & CREATION</span><h2>Video preferences</h2></div></div><label>Default aspect ratio<select value={ratio} onChange={e=>setRatio(e.target.value)}><option>16:9</option><option>9:16</option><option>1:1</option></select></label><label>Preferred preview quality<select value={quality} onChange={e=>setQuality(e.target.value)}><option>720p</option><option>1080p</option><option>4K</option></select></label><label id="notification-preferences" className="sf-toggle-row">In-app notifications<input type="checkbox" checked={notifications} onChange={e=>setNotifications(e.target.checked)}/></label><p className="sf-hint">Preferences are local UI settings. Provider output options may override them.</p></section>
 <section className="sf-section sf-help"><div className="sf-section-head"><div><span className="sf-kicker">HERE WHEN YOU NEED IT</span><h2>AI Help Assistant</h2></div><span className="sf-assistant-mark">✦</span></div><p className="sf-help-intro">Ask how StoryForge works, or choose a help topic below.</p><div className="sf-ask-row"><input value={question} onChange={e=>setQuestion(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')ask()}} placeholder="Ask: how do I generate a video?"/><button onClick={ask}>ASK ↗</button></div>{answer&&<div className="sf-answer"><b>STORYFORGE ASSISTANT</b><p>{answer}</p></div>}<div className="sf-faq">{topics.map((t,i)=><div className="sf-faq-item" key={t.q}><button onClick={()=>setOpen(open===i?-1:i)}><span>{t.q}</span><span>{open===i?'−':'＋'}</span></button>{open===i&&<p>{t.a}</p>}</div>)}</div></section></div>{guidelinesOpen&&<div className="sf-guidelines-page" role="dialog" aria-modal="true" aria-label="Community Guidelines"><header className="sf-guidelines-header"><button type="button" onClick={()=>setGuidelinesOpen(false)} aria-label="Back to Settings">←</button><span className="sf-kicker">STORYFORGE COMMUNITY</span><span className="sf-guidelines-spacer"/></header><article className="sf-guidelines-content"><span className="sf-kicker">THE CREATOR'S CODE</span><h1>Community <em>Guidelines.</em></h1><p className="sf-guidelines-lead">A creative space works best when everyone feels respected, safe, and welcome.</p><section><h2>01 · Be respectful</h2><p>Treat other creators with kindness. Do not harass, threaten, bully, or target people with hateful content.</p></section><section><h2>02 · Create responsibly</h2><p>Keep stories appropriate for a broad audience. Do not create or share content that promotes real-world harm or exploitation.</p></section><section><h2>03 · Respect ownership</h2><p>Share only videos, images, music, and other material you created or have permission to use. Respect creators' rights and privacy.</p></section><section><h2>04 · Be transparent</h2><p>Clearly identify AI-generated work and avoid presenting someone else's work as your own.</p></section><section><h2>05 · Protect your account</h2><p>Never share API keys, passwords, or private information. Follow the terms and safety rules of connected providers.</p></section><button type="button" className="sf-guidelines-done" onClick={()=>setGuidelinesOpen(false)}>I UNDERSTAND <span>→</span></button></article></div>}<BottomNav/></main>
}