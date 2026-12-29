'use client'

import {useCallback,useEffect,useRef,useState} from 'react'
import type {TouchEvent,WheelEvent} from 'react'
import BottomNav from '../bottom-nav'
import {forYouCatalog,type CatalogVideo} from '../video-catalog'
import { fetchPublicVideos } from '../../../lib/public-video-library'

type FeedVideo={id:string;title:string;videoUrl:string;embedUrl?:string;sourceUrl?:string;genre:string;kind:string;duration:string;description:string;poster:string;sourceName:string;sourceCredit:string;aiGenerated:boolean;createdAt?:string}
type UploadRecord={id:string;title:string;genre:string;kind:string;duration:string;description:string;createdAt:string;blob:Blob;aiConfirmed?:boolean}
const KEY='storyforge-generated-videos-v1'
const WATCH='storyforge-watch-progress-v1'
const LIKES='storyforge-likes-v1'
const DISLIKES='storyforge-dislikes-v1'
const SAVED='storyforge-saved-videos-v1'
const WATCHED='storyforge-for-you-watched-v1'
const COMMENTS='storyforge-for-you-comments-v1'
const FAILED='storyforge-unplayable-videos-v1'
const DB='storyforge-discover-db'

function readJSON<T>(key:string,fallback:T):T{try{const value=JSON.parse(localStorage.getItem(key)||'null');return value??fallback}catch{return fallback}}
function openDB():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('uploads'))req.result.createObjectStore('uploads',{keyPath:'id'})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function getUploads():Promise<UploadRecord[]>{const db=await openDB();return new Promise((resolve,reject)=>{const req=db.transaction('uploads').objectStore('uploads').getAll();req.onsuccess=()=>resolve(req.result as UploadRecord[]);req.onerror=()=>reject(req.error)})}
function toCatalogVideo(v:CatalogVideo):FeedVideo{return{id:v.id,title:v.title,videoUrl:v.videoUrl,embedUrl:v.embedUrl,sourceUrl:v.sourceUrl,genre:v.genre,kind:v.kind,duration:v.duration,description:v.id==='ai-the-prompter'?'A psychological sci-fi short film made with AI-generated imagery, voice and sound.':v.description,poster:v.poster||fallbackPoster(v.title,v.genre),sourceName:v.id==='ai-the-prompter'?'Midnight Monkeys':(v.episode||'ZSA Collection').split(' · ')[0],sourceCredit:v.id==='ai-the-prompter'?'Higgsfield AI Film Festival':(v.episode||'ZSA Collection').split(' · ').slice(1).join(' · '),aiGenerated:true,createdAt:v.createdAt}}
function fallbackPoster(title:string,genre:string){
 const safe=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]||char))
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1280"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#182b46"/><stop offset=".55" stop-color="#4c3269"/><stop offset="1" stop-color="#111827"/></linearGradient><radialGradient id="r"><stop stop-color="#a78bfa" stop-opacity=".42"/><stop offset="1" stop-color="#a78bfa" stop-opacity="0"/></radialGradient></defs><rect width="720" height="1280" fill="url(#g)"/><circle cx="520" cy="340" r="390" fill="url(#r)"/><path d="M0 900 Q260 760 720 930 V1280 H0Z" fill="#080d18" fill-opacity=".48"/><text x="58" y="1020" fill="#c4b5fd" font-family="Arial,sans-serif" font-size="26" letter-spacing="7">ZSA STUDIO · ${safe(genre.toUpperCase())}</text><text x="58" y="1100" fill="white" font-family="Arial,sans-serif" font-size="52" font-weight="700">${safe(title.slice(0,25))}</text><text x="58" y="1165" fill="#d1d5db" font-family="Arial,sans-serif" font-size="25">VIDEO PREVIEW</text></svg>'
 return 'data:image/svg+xml;charset=UTF-8,'+encodeURIComponent(svg)
}

function playerUrl(v:FeedVideo){if(!v.embedUrl)return '';try{const u=new URL(v.embedUrl);u.searchParams.set('autoplay','1');u.searchParams.set('mute','0');u.searchParams.set('controls','0');u.searchParams.set('playsinline','1');u.searchParams.set('rel','0');u.searchParams.set('modestbranding','1');u.searchParams.set('iv_load_policy','3');u.searchParams.set('cc_load_policy','0');u.searchParams.set('cc','0');u.searchParams.set('texttrack','off');u.searchParams.set('subtitles','0');u.searchParams.set('captions','0');u.searchParams.set('showinfo','0');if(/(^|\\.)youtube(-nocookie)?\\.com$/i.test(u.hostname)){u.searchParams.set('cc_load_policy','0');u.searchParams.set('cc_lang_pref','');u.searchParams.set('hl','en')}if(/(^|\\.)vimeo\\.com$/i.test(u.hostname)){u.searchParams.set('texttrack','off');u.searchParams.set('dnt','1')}return u.toString()}catch{return v.embedUrl}}

// Randomize the feed once per session, without repeating a video until the shuffled list is exhausted.
function shuffleFeed(videos:FeedVideo[]):FeedVideo[]{
 const result=[...videos]
 for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]]}
 const firstPrompter=result[0]?.id==='ai-the-prompter'?result.findIndex(v=>v.id!=='ai-the-prompter'):-1
 if(firstPrompter>0)[result[0],result[firstPrompter]]=[result[firstPrompter],result[0]]
 return result
}

function rankFeed(videos:FeedVideo[],likes:Record<string,boolean>,dislikes:Record<string,boolean>,saved:string[],watched:Record<string,number>):FeedVideo[]{
 const affinity=new Map<string,number>()
 const originalOrder=new Map(videos.map((video,index)=>[video.id,index]))
 const add=(v:FeedVideo,weight:number)=>{for(const tag of [v.genre,v.kind]){const key=String(tag||'').trim().toLowerCase();if(key)affinity.set(key,(affinity.get(key)||0)+weight)}}
 videos.forEach(v=>{if(likes[v.id])add(v,3);if(saved.includes(v.id))add(v,2);if(dislikes[v.id])add(v,-5)})
 return [...videos].sort((a,b)=>{
  const score=(v:FeedVideo)=>{
   const tags=[v.genre,v.kind].map(x=>String(x||'').trim().toLowerCase())
   const preference=tags.reduce((sum,tag)=>sum+(affinity.get(tag)||0),0)
   const seen=watched[v.id]||0
   return preference-(seen?Math.min(4,1+seen*.5):0)+(likes[v.id]?2:0)+(saved.includes(v.id)?1:0)-(dislikes[v.id]?8:0)
  }
  return score(b)-score(a)||(originalOrder.get(a.id)||0)-(originalOrder.get(b.id)||0)
 })
}

export default function ForYouPage(){
 const [items,setItems]=useState<FeedVideo[]>(()=>shuffleFeed(forYouCatalog.map(toCatalogVideo)))
 const [index,setIndex]=useState(0)
 const [likes,setLikes]=useState<Record<string,boolean>>({})
 const [dislikes,setDislikes]=useState<Record<string,boolean>>({})
 const [saved,setSaved]=useState<string[]>([])
 const [watched,setWatched]=useState<Record<string,number>>({})
 const [more,setMore]=useState(false)
 const [commentsOpen,setCommentsOpen]=useState(false)
 const [commentDraft,setCommentDraft]=useState('')
 const [comments,setComments]=useState<Record<string,{id:string;text:string}[]>>({})
 const touchY=useRef<number|null>(null)
 const wheelLock=useRef(false)
 const uploadUrls=useRef<Record<string,string>>({})
 const current=items[index]

 const refreshFeed=useCallback(async()=>{
  const generated=readJSON<any[]>(KEY,[]).filter(v=>v?.videoUrl).map(v=>({id:String(v.id),title:v.title||'Untitled AI Story',videoUrl:v.videoUrl,genre:v.genre||'Original',kind:'AI Story',duration:v.duration?String(v.duration)+'s':'AI video',description:'An original video from your ZSA studio.',poster:fallbackPoster(v.title||'Untitled AI Story',v.genre||'Original'),sourceName:'ZSA Creator',sourceCredit:'Original ZSA creation',aiGenerated:true,createdAt:v.createdAt} as FeedVideo))
  let uploads:FeedVideo[]=[]
  try{
   const rows=await getUploads()
   const valid=rows.filter(v=>v.aiConfirmed===true&&v.blob instanceof Blob)
   const liveIds=new Set(valid.map(v=>v.id))
   Object.entries(uploadUrls.current).forEach(([id,url])=>{if(!liveIds.has(id)){URL.revokeObjectURL(url);delete uploadUrls.current[id]}})
   uploads=valid.map(v=>{if(!uploadUrls.current[v.id])uploadUrls.current[v.id]=URL.createObjectURL(v.blob);return{id:v.id,title:v.title||'Uploaded video',videoUrl:uploadUrls.current[v.id],genre:v.genre||'Original',kind:v.kind||'Short Drama',duration:v.duration||'Uploaded',description:v.description||'User-uploaded video.',poster:fallbackPoster(v.title||'Uploaded video',v.genre||'Original'),sourceName:'ZSA Upload',sourceCredit:'Uploaded to ZSA',aiGenerated:true,createdAt:v.createdAt}})
  }catch{}
  let publicUploads:FeedVideo[]=[]
  try{
   const rows=await fetchPublicVideos()
   publicUploads=rows.map(v=>({id:v.id,title:v.title,videoUrl:v.video_url,genre:v.genre||'Original',kind:v.kind,duration:'Uploaded video',description:v.description||'Public video shared by a ZSA creator.',poster:fallbackPoster(v.title||'Community video',v.genre||'Original'),sourceName:v.uploader_name,sourceCredit:'Community upload',aiGenerated:false,createdAt:v.created_at}))
  }catch{}
  let providerVideos:FeedVideo[]=[]
  try{
   const response=await fetch('/api/catalog/search?q=animation',{cache:'no-store'})
   if(response.ok){
    const payload=await response.json()
    providerVideos=(Array.isArray(payload.results)?payload.results:[]).map((v:any)=>({
     id:String(v.id),title:String(v.title||'Public video'),videoUrl:String(v.videoUrl||''),embedUrl:v.embedUrl||undefined,sourceUrl:v.sourceUrl||undefined,
     genre:String(v.genre||'Public video'),kind:String(v.kind||'Movie'),duration:String(v.duration||'Video'),description:String(v.description||'Public video from an external provider.'),
     poster:String(v.poster||fallbackPoster(String(v.title||'Public video'),String(v.genre||'Public video'))),
     sourceName:String(v.episode||'Public provider').split(' · ')[0],sourceCredit:String(v.episode||'Public provider').split(' · ').slice(1).join(' · ')||'Public provider',
     aiGenerated:false,createdAt:v.createdAt||undefined
    } as FeedVideo)).filter((v:FeedVideo)=>v.id&&(v.videoUrl||v.embedUrl))
   }
  }catch{}
  const catalog=forYouCatalog.map(toCatalogVideo)
  const unique=new Map<string,FeedVideo>()
  // Combine the full catalog with generated and confirmed uploads, then shuffle only when the feed changes.
  ;[...providerVideos,...catalog,...generated,...uploads,...publicUploads].forEach(v=>{if(v.id&&!unique.has(v.id))unique.set(v.id,v)})
  const failedIds=new Set(readJSON<string[]>(FAILED,[]))
  const next=[...unique.values()].filter(video=>!failedIds.has(video.id))
  setItems(previous=>{
   const previousIds=previous.map(v=>v.id).sort().join('|')
   const nextIds=next.map(v=>v.id).sort().join('|')
   if(previousIds===nextIds)return previous
   return shuffleFeed(next)
  })
 },[])

 useEffect(()=>{
  setLikes(readJSON(LIKES,{}));setDislikes(readJSON(DISLIKES,{}));setSaved(readJSON(SAVED,[]));setWatched(readJSON(WATCHED,{}));setComments(readJSON(COMMENTS,{}))
  void refreshFeed()
  const onStorage=(e:StorageEvent)=>{if(!e.key||[KEY].includes(e.key))void refreshFeed();if(e.key===LIKES)setLikes(readJSON(LIKES,{}));if(e.key===DISLIKES)setDislikes(readJSON(DISLIKES,{}));if(e.key===SAVED)setSaved(readJSON(SAVED,[]));if(e.key===WATCHED)setWatched(readJSON(WATCHED,{}));if(e.key===COMMENTS)setComments(readJSON(COMMENTS,{}))}
  window.addEventListener('storage',onStorage)
  const poll=window.setInterval(()=>void refreshFeed(),5000)
  return()=>{window.removeEventListener('storage',onStorage);window.clearInterval(poll);Object.values(uploadUrls.current).forEach(URL.revokeObjectURL);uploadUrls.current={}}
 },[refreshFeed])

 const markUnplayable=useCallback((videoId:string)=>{
  const failed=readJSON<string[]>(FAILED,[])
  if(!failed.includes(videoId)){failed.push(videoId);try{localStorage.setItem(FAILED,JSON.stringify(failed))}catch{}}
  setItems(previous=>previous.filter(video=>video.id!==videoId))
 },[])

 const go=useCallback((delta:number)=>{setMore(false);setCommentsOpen(false);if(current){const next={...watched,[current.id]:(watched[current.id]||0)+1};setWatched(next);try{localStorage.setItem(WATCHED,JSON.stringify(next))}catch{}}setIndex(i=>Math.max(0,Math.min(items.length-1,i+delta)))},[items.length,current,watched])
 useEffect(()=>{const onKey=(e:KeyboardEvent)=>{if(e.key==='ArrowDown'||e.key==='PageDown'){e.preventDefault();go(1)}if(e.key==='ArrowUp'||e.key==='PageUp'){e.preventDefault();go(-1)}};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey)},[go])
 useEffect(()=>{if(index>=items.length)setIndex(Math.max(0,items.length-1))},[index,items.length])

 // Re-rank recommendations from local feedback while keeping the currently playing item in place.
 useEffect(()=>{
  if(items.length<2)return
  const currentId=items[index]?.id
  const ranked=rankFeed(items,likes,dislikes,saved,watched)
  if(ranked.every((video,i)=>video.id===items[i]?.id))return
  const nextIndex=currentId?ranked.findIndex(v=>v.id===currentId):0
  setItems(ranked)
  setIndex(Math.max(0,nextIndex))
 },[items, index, likes, dislikes, saved, watched])

 const toggleLike=()=>{if(!current)return;const next={...likes,[current.id]:!likes[current.id]};if(next[current.id]&&dislikes[current.id]){const d={...dislikes,[current.id]:false};setDislikes(d);localStorage.setItem(DISLIKES,JSON.stringify(d))}setLikes(next);localStorage.setItem(LIKES,JSON.stringify(next))}
 const toggleDislike=()=>{if(!current)return;const next={...dislikes,[current.id]:!dislikes[current.id]};if(next[current.id]&&likes[current.id]){const l={...likes,[current.id]:false};setLikes(l);localStorage.setItem(LIKES,JSON.stringify(l))}setDislikes(next);localStorage.setItem(DISLIKES,JSON.stringify(next))}
 const toggleSave=()=>{if(!current)return;const next=saved.includes(current.id)?saved.filter(x=>x!==current.id):[...saved,current.id];setSaved(next);localStorage.setItem(SAVED,JSON.stringify(next))}
 const addComment=(e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault();if(!current)return;const text=commentDraft.trim();if(!text)return;const next={...comments,[current.id]:[{id:String(Date.now()),text},...(comments[current.id]||[])]};setComments(next);localStorage.setItem(COMMENTS,JSON.stringify(next));setCommentDraft('')}
 const share=async()=>{if(!current)return;const url=current.sourceUrl||window.location.href;try{if(navigator.share)await navigator.share({title:current.title,text:current.description,url});else await navigator.clipboard.writeText(url)}catch{}}
 const onTouchStart=(e:TouchEvent)=>{touchY.current=e.touches[0].clientY}
 const onTouchEnd=(e:TouchEvent)=>{if(touchY.current===null)return;const diff=touchY.current-e.changedTouches[0].clientY;if(Math.abs(diff)>45)go(diff>0?1:-1);touchY.current=null}
 const onWheel=(e:WheelEvent)=>{e.preventDefault();if(wheelLock.current||Math.abs(e.deltaY)<25)return;wheelLock.current=true;go(e.deltaY>0?1:-1);window.setTimeout(()=>{wheelLock.current=false},450)}
 return <main className="sf-foryou-page">
  {current?<section className="sf-foryou-slide" key={current.id}>
   <div className="sf-foryou-media">
    {current.embedUrl?<iframe key={current.id} src={playerUrl(current)} title={current.title} onError={()=>markUnplayable(current.id)} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen/>:<video key={current.id} src={current.videoUrl} autoPlay playsInline controls={false} poster={current.poster||undefined} onLoadedMetadata={e=>{const video=e.currentTarget;for(const track of Array.from(video.textTracks))track.mode="disabled";video.textTracks.addEventListener("addtrack",event=>{if(event.track)event.track.mode="disabled"})}} onLoadedData={e=>{for(const track of Array.from(e.currentTarget.textTracks))track.mode="disabled"}} onCanPlay={e=>{for(const track of Array.from(e.currentTarget.textTracks))track.mode="disabled"}} onError={()=>markUnplayable(current.id)}/>}
    <div className="sf-foryou-gesture-layer" aria-label="Swipe or scroll to change videos" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onWheel={onWheel}/>
   </div>
   <aside className="sf-foryou-actions" aria-label="Video actions">
    <button onClick={toggleLike} className={likes[current.id]?'active':''} aria-label="Like"><svg viewBox="0 0 24 24"><path d="M7 10v11H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3Zm0 0 5-8c1.5 0 2.5 1.2 2.2 2.7L13 10h5.8a2 2 0 0 1 2 2.4l-1.5 7A2 2 0 0 1 17.3 21H7"/></svg><span>Like</span></button>
    <button onClick={toggleDislike} className={dislikes[current.id]?'active':''} aria-label="Dislike"><svg viewBox="0 0 24 24"><path d="M7 14V3H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3Zm0 0 5 8c1.5 0 2.5-1.2 2.2-2.7L13 14h5.8a2 2 0 0 0 2-2.4l-1.5-7A2 2 0 0 0 17.3 3H7"/></svg><span>Dislike</span></button>
    <button onClick={()=>{setCommentsOpen(v=>!v);setMore(false)}} className={commentsOpen?'active':''} aria-label="Comments" aria-expanded={commentsOpen}><svg viewBox="0 0 24 24"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6.5A7.5 7.5 0 1 1 20 11.5Z"/></svg><span>Comments</span></button>
    <button onClick={toggleSave} className={saved.includes(current.id)?'active':''} aria-label="Save"><svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4V3Z"/></svg><span>{saved.includes(current.id)?'Saved':'Save'}</span></button>
    <button onClick={()=>setMore(v=>!v)} aria-label="More" aria-expanded={more} aria-controls="sf-foryou-more-menu"><svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg><span>More</span></button>
   </aside>
   {commentsOpen&&<section className="sf-foryou-comments-panel" aria-label="Comments">
    <header><strong>Comments ({(comments[current.id]||[]).length})</strong><button type="button" onClick={()=>setCommentsOpen(false)} aria-label="Close comments">×</button></header>
    <form onSubmit={addComment}><textarea value={commentDraft} onChange={e=>setCommentDraft(e.target.value)} placeholder="Add a comment..." maxLength={500} rows={2}/><button type="submit" disabled={!commentDraft.trim()}>Post</button></form>
    <div className="sf-foryou-comments-list">{(comments[current.id]||[]).length?(comments[current.id]||[]).map(comment=><article key={comment.id}><strong>You</strong><p>{comment.text}</p></article>):<p className="sf-foryou-no-comments">No comments yet. Be the first to comment.</p>}</div>
    <small>Comments are currently saved on this device only.</small>
   </section>}
   {more&&<>
    <button className="sf-foryou-more-backdrop" aria-label="Close video information" onClick={()=>setMore(false)}/>
    <div id="sf-foryou-more-menu" className="sf-foryou-more" role="dialog" aria-label="Video information" onClick={e=>e.stopPropagation()}>
     <div className="sf-foryou-more-profile"><span className="sf-foryou-more-avatar">{(current.sourceName||'Z').trim().charAt(0).toUpperCase()}</span><div><strong>{current.sourceName||'Unknown creator'}</strong><small>{current.sourceCredit||'Video source'}</small></div></div>
     <div className="sf-foryou-more-details">
      <strong>{current.title}</strong>
      <span>{current.kind} · {current.genre}</span>
      <span>{current.duration}</span>
      <p>{current.description}</p>
      {current.aiGenerated&&<small className="sf-foryou-more-ai">AI-generated</small>}
     </div>
     {current.sourceUrl&&<button onClick={()=>{window.open(current.sourceUrl,'_blank','noopener,noreferrer');setMore(false)}}>Open original source ↗</button>}
     <button onClick={()=>setMore(false)}>Close</button>
    </div>
   </>}
  </section>:<div className="sf-foryou-empty">No videos available yet. Create or upload a video to see it here.</div>}
  <BottomNav/>
 </main>
}
