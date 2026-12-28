'use client'

import {useCallback,useEffect,useRef,useState} from 'react'
import type {TouchEvent,WheelEvent} from 'react'
import Link from 'next/link'
import BottomNav from '../bottom-nav'

type FeedVideo={id:string;title:string;videoUrl:string;embedUrl?:string;sourceUrl?:string;genre:string;kind:string;duration:string;description:string;poster:string;sourceName:string;createdAt?:string}
const KEY='storyforge-generated-videos-v1'
const WATCH='storyforge-watch-progress-v1'
const LIKES='storyforge-likes-v1'
const DISLIKES='storyforge-dislikes-v1'
const SAVED='storyforge-saved-videos-v1'
const samples:FeedVideo[]=[
{id:'ai-the-prompter',title:'The Prompter',videoUrl:'',embedUrl:'https://www.youtube-nocookie.com/embed/_MhKwYjkWFc',sourceUrl:'https://www.youtube.com/watch?v=_MhKwYjkWFc',genre:'Sci-Fi',kind:'Short Drama',duration:'11:00',description:'A psychological sci-fi short film made with AI-generated imagery, voice and sound.',poster:'https://i.ytimg.com/vi/_MhKwYjkWFc/hqdefault.jpg',sourceName:'Midnight Monkeys · Higgsfield AI Film Festival'},
{id:'ai-the-last-light',title:'The Last Light',videoUrl:'',embedUrl:'https://www.youtube-nocookie.com/embed/Xo_44VjyyZk',sourceUrl:'https://www.youtube.com/watch?v=Xo_44VjyyZk',genre:'Adventure',kind:'Short Drama',duration:'5:52',description:'A cinematic short film presented by its creator as an AI-made production.',poster:'https://i.ytimg.com/vi/Xo_44VjyyZk/hqdefault.jpg',sourceName:'Marcus Samora · Higgsfield AI Film Festival'},
{id:'ai-one-more-minute',title:'One More Minute',videoUrl:'',embedUrl:'https://www.youtube-nocookie.com/embed/8icJ67IsXnc',sourceUrl:'https://www.youtube.com/watch?v=8icJ67IsXnc',genre:'Animation',kind:'Short Drama',duration:'6:29',description:'An AI-generated stop-motion-style animated short film.',poster:'https://i.ytimg.com/vi/8icJ67IsXnc/hqdefault.jpg',sourceName:'Higgsfield Animation'},
{id:'ai-genesis',title:'Genesis',videoUrl:'',embedUrl:'https://www.youtube-nocookie.com/embed/0bVBlWtjs0w',sourceUrl:'https://www.youtube.com/watch?v=0bVBlWtjs0w',genre:'Sci-Fi',kind:'Movie',duration:'AI short film',description:'An AI-created science-fiction short film with human editorial oversight.',poster:'https://i.ytimg.com/vi/0bVBlWtjs0w/hqdefault.jpg',sourceName:'Imagination Studio'},
{id:'collection-before-it-goes-quiet',title:'Before It Goes Quiet',videoUrl:'',embedUrl:'https://www.youtube-nocookie.com/embed/dTEU7pm4hAk',sourceUrl:'https://www.youtube.com/watch?v=dTEU7pm4hAk',genre:'Drama',kind:'Short Drama',duration:'8:47',description:'An animated reflection on memory, childhood and finding the courage to speak.',poster:'https://i.ytimg.com/vi/dTEU7pm4hAk/hqdefault.jpg',sourceName:'Pasha Dergachev · The Blue Horizon AI'},
{id:'collection-planet-9-chapter-2',title:'Planet 9 · Chapter 2',videoUrl:'',embedUrl:'https://www.youtube-nocookie.com/embed/PxhV-C1C3AI',sourceUrl:'https://www.youtube.com/watch?v=PxhV-C1C3AI',genre:'Sci-Fi',kind:'Series',duration:'3:00',description:'An original science-fiction series episode.',poster:'https://i.ytimg.com/vi/PxhV-C1C3AI/hqdefault.jpg',sourceName:'Last Sumerian · Planet 9'}
]
function readJSON<T>(key:string,fallback:T):T{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}}
function playerUrl(v:FeedVideo){if(v.embedUrl){const u=new URL(v.embedUrl);u.searchParams.set('autoplay','1');u.searchParams.set('mute','0');u.searchParams.set('controls','1');u.searchParams.set('playsinline','1');u.searchParams.set('rel','0');return u.toString()}return ''}
export default function ForYouPage(){
 const [items,setItems]=useState<FeedVideo[]>(samples),[index,setIndex]=useState(0),[likes,setLikes]=useState<Record<string,boolean>>({}),[dislikes,setDislikes]=useState<Record<string,boolean>>({}),[saved,setSaved]=useState<string[]>([]),[more,setMore]=useState(false)
 const touchY=useRef<number|null>(null),wheelLock=useRef(false),current=items[index]
 useEffect(()=>{
  const generated=readJSON<any[]>(KEY,[]).filter(v=>v?.videoUrl).map(v=>({id:String(v.id),title:v.title||'Untitled AI Story',videoUrl:v.videoUrl,genre:v.genre||'Original',kind:'AI Story',duration:v.duration?String(v.duration)+'s':'AI video',description:'An original video from your ZSA studio.',poster:'',sourceName:'ZSA Creator',createdAt:v.createdAt}))
  const l=readJSON<Record<string,boolean>>(LIKES,{}),d=readJSON<Record<string,boolean>>(DISLIKES,{}),s=readJSON<string[]>(SAVED,[])
  setLikes(l);setDislikes(d);setSaved(s)
  const history=readJSON<Record<string,number>>(WATCH,{})
  const ranked=[...samples,...generated].sort((a,b)=>Number(!!l[b.id])+Number(!!s.includes(b.id))+Number(history[b.id]||0)/100-Number(!!l[a.id])-Number(!!s.includes(a.id))-Number(history[a.id]||0)/100)
  setItems(ranked)
 },[])
 const go=useCallback((delta:number)=>setIndex(i=>Math.max(0,Math.min(items.length-1,i+delta))),[items.length])
 useEffect(()=>{const onKey=(e:KeyboardEvent)=>{if(e.key==='ArrowDown'||e.key==='PageDown'){e.preventDefault();go(1)}if(e.key==='ArrowUp'||e.key==='PageUp'){e.preventDefault();go(-1)}};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey)},[go])
 const toggleLike=()=>{if(!current)return;const next={...likes,[current.id]:!likes[current.id]};if(next[current.id]&&dislikes[current.id]){const d={...dislikes,[current.id]:false};setDislikes(d);localStorage.setItem(DISLIKES,JSON.stringify(d))}setLikes(next);localStorage.setItem(LIKES,JSON.stringify(next))}
 const toggleDislike=()=>{if(!current)return;const next={...dislikes,[current.id]:!dislikes[current.id]};if(next[current.id]&&likes[current.id]){const l={...likes,[current.id]:false};setLikes(l);localStorage.setItem(LIKES,JSON.stringify(l))}setDislikes(next);localStorage.setItem(DISLIKES,JSON.stringify(next))}
 const toggleSave=()=>{if(!current)return;const next=saved.includes(current.id)?saved.filter(x=>x!==current.id):[...saved,current.id];setSaved(next);localStorage.setItem(SAVED,JSON.stringify(next))}
 const share=async()=>{if(!current)return;const url=current.sourceUrl||window.location.href;try{if(navigator.share)await navigator.share({title:current.title,text:current.description,url});else await navigator.clipboard.writeText(url)}catch{}}
 const onTouchStart=(e:TouchEvent)=>{touchY.current=e.touches[0].clientY}
 const onTouchEnd=(e:React.TouchEvent)=>{if(touchY.current===null)return;const diff=touchY.current-e.changedTouches[0].clientY;if(Math.abs(diff)>45)go(diff>0?1:-1);touchY.current=null}
 const onWheel=(e:WheelEvent)=>{if(wheelLock.current||Math.abs(e.deltaY)<25)return;wheelLock.current=true;go(e.deltaY>0?1:-1);window.setTimeout(()=>{wheelLock.current=false},450)}
 const title=current?.title||'You’re all caught up'
 return <main className="sf-foryou-page" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onWheel={onWheel}>
  <header className="sf-foryou-top"><Link href="/dashboard" aria-label="ZSA Home">ZSA</Link><span>FOR YOU</span><Link href="/dashboard/discover" aria-label="Discover">⌕</Link></header>
  {current?<section className="sf-foryou-slide" key={current.id}>
   <div className="sf-foryou-media">
    {current.embedUrl?<iframe key={current.id} src={playerUrl(current)} title={current.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen/>:<video key={current.id} src={current.videoUrl} autoPlay loop playsInline controls poster={current.poster||undefined}/>}
   </div>
   <div className="sf-foryou-shade"/>
   <div className="sf-foryou-info"><span className="sf-foryou-kind">{current.kind} · {current.genre}</span><h1>{title}</h1><b>{current.sourceName}</b><p>{current.description}</p><small>{index+1} / {items.length}</small></div>
   <aside className="sf-foryou-actions" aria-label="Video actions">
    <button onClick={toggleLike} className={likes[current.id]?'active':''} aria-label="Like"><svg viewBox="0 0 24 24"><path d="M7 10v11H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3Zm0 0 5-8c1.5 0 2.5 1.2 2.2 2.7L13 10h5.8a2 2 0 0 1 2 2.4l-1.5 7A2 2 0 0 1 17.3 21H7"/></svg><span>Like</span></button>
    <button onClick={toggleDislike} className={dislikes[current.id]?'active':''} aria-label="Dislike"><svg viewBox="0 0 24 24"><path d="M7 14V3H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3Zm0 0 5 8c1.5 0 2.5-1.2 2.2-2.7L13 14h5.8a2 2 0 0 0 2-2.4l-1.5-7A2 2 0 0 0 17.3 3H7"/></svg><span>Dislike</span></button>
    <button onClick={share} aria-label="Share"><svg viewBox="0 0 24 24"><path d="M12 16V3m-5 5 5-5 5 5M5 13v7h14v-7"/></svg><span>Share</span></button>
    <button onClick={toggleSave} className={saved.includes(current.id)?'active':''} aria-label="Save"><svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4V3Z"/></svg><span>{saved.includes(current.id)?'Saved':'Save'}</span></button>
    <button onClick={()=>setMore(v=>!v)} aria-label="More"><svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg><span>More</span></button>
   </aside>
   {more&&<div className="sf-foryou-more"><button onClick={()=>{if(current.sourceUrl)window.open(current.sourceUrl,'_blank','noopener,noreferrer');setMore(false)}}>Open original source ↗</button><button onClick={()=>setMore(false)}>Close</button></div>}
   <div className="sf-foryou-swipe-hint">SWIPE UP FOR NEXT</div>
   <div className="sf-foryou-pager"><button onClick={()=>go(-1)} disabled={index===0} aria-label="Previous video">↑</button><button onClick={()=>go(1)} disabled={index===items.length-1} aria-label="Next video">↓</button></div>
  </section>:<div className="sf-foryou-empty">No videos available yet. Visit Discover to explore films.</div>}
  <BottomNav/>
 </main>
}
