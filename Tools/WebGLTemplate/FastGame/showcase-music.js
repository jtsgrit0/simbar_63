export const SHOWCASE_MUSIC=Object.freeze({playlistId:null,videos:Object.freeze({
  freewill:'_3QB-ELhylg',
  julywantsmore:'6GeKnHYh1y4',
  'the-fix':'zV3q25BNEDg',
  'the-volunteers':'-4GlIXPqMic',
  polyamory:'uiQL37pOKSw',
  'silica-gel':'RX8kIVOcMhw',
  'se-so-neon':'bD6f3uC14g4',
  hyukoh:'bisnUG72klo',
  'the-black-skirts':'u3IiXH7T7iw'
})});
let cache=null,cachedUntil=0;
export function normalizeShowcaseMusic(data,now=Date.now()){
  const videos={...SHOWCASE_MUSIC.videos},fresh={};
  for(const id of Object.keys(videos)){
    const item=data?.videos?.[id],checked=Date.parse(item?.checkedAt),published=Date.parse(item?.publishedAt);
    if(typeof item?.videoId!=='string'||!/^[A-Za-z0-9_-]{11}$/.test(item.videoId)||!Number.isFinite(checked)||checked>now+300000||!Number.isFinite(published)||published>now+300000)continue;
    videos[id]=item.videoId;
    if(now-checked<24*60*60*1000)fresh[id]=true;
  }
  return {playlistId:null,videos,fresh};
}
export async function loadShowcaseMusic(){
  if(cache&&Date.now()<cachedUntil)return cache;
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),3000);
  try{
    const base=new URL('../../',import.meta.url);
    if(base.origin!==location.origin)return SHOWCASE_MUSIC;
    const res=await fetch(new URL('showcase-latest.json',base),{signal:ctrl.signal,cache:'no-cache',credentials:'same-origin'});
    if(!res.ok)throw new Error('Latest videos unavailable');
    cache=normalizeShowcaseMusic(await res.json());cachedUntil=Date.now()+60000;
    return cache;
  }catch{return cache||SHOWCASE_MUSIC;}
  finally{clearTimeout(timer);}
}
export function showcaseMusicFor(lineup,source){
  const videos={},fresh={};
  for(const id of lineup){
    if(!Object.hasOwn(SHOWCASE_MUSIC.videos,id))continue;
    videos[id]=source?.videos?.[id]??SHOWCASE_MUSIC.videos[id];
    if(source?.fresh?.[id])fresh[id]=true;
  }
  return {playlistId:null,videos,fresh};
}
