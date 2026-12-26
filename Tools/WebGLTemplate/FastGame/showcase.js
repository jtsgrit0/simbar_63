export const SHOWCASE_BANDS=Object.freeze([
  Object.freeze({id:'freewill',en:'Freewill',ko:'\ud504\ub9ac\uc70c'}),
  Object.freeze({id:'julywantsmore',en:'JulyWantsMore',ko:'\uc904\ub77c\uc774\uc6d0\uce20\ubaa8\uc5b4'}),
  Object.freeze({id:'the-fix',en:'THE FIX',ko:'\ub354 \ud53d\uc2a4'}),
  Object.freeze({id:'the-volunteers',en:'The Volunteers',ko:'\ub354 \ubc1c\ub8ec\ud2f0\uc5b4\uc2a4'}),
  Object.freeze({id:'polyamory',en:'Polyamory',ko:'\ud3f4\ub9ac\uc544\ubaa8\ub9ac'}),
  Object.freeze({id:'silica-gel',genre:'rock',stageEn:'Afterglow',stageKo:'\uc794\uad11',en:'Silica Gel',ko:'\uc2e4\ub9ac\uce74\uac94'}),
  Object.freeze({id:'se-so-neon',genre:'rock',stageEn:'Dawn Wave',stageKo:'\uc0c8\ubcbd \ud30c\uc7a5',en:'SE SO NEON',ko:'\uc0c8\uc18c\ub144'}),
  Object.freeze({id:'hyukoh',genre:'rock',stageEn:'Slow Orbit',stageKo:'\ub290\ub9b0 \uada4\ub3c4',en:'HYUKOH',ko:'\ud601\uc624'}),
  Object.freeze({id:'the-black-skirts',genre:'rock',stageEn:'Violet Echo',stageKo:'\ubcf4\ub78f\ube5b \uc5ec\uc6b4',en:'The Black Skirts',ko:'\uac80\uc815\uce58\ub9c8'})
]);
export const SHOWCASE_LIMIT=5;
const byId=new Map(SHOWCASE_BANDS.map(band=>[band.id,band]));
export const showcaseBand=id=>byId.get(id)||null;
export function sanitizeShowcase(value){
  return Array.isArray(value)?Array.from(new Set(value.filter(id=>typeof id==='string'&&(byId.has(id)||/^artist-[1-9]\d{0,6}$/.test(id))))).slice(0,SHOWCASE_LIMIT):[];
}
export function showcaseSet(lineup,secondsLeft){
  if(!lineup?.length)return null;
  const elapsed=Math.max(0,Math.min(180,180-(Number.isFinite(secondsLeft)?secondsLeft:180)));
  return lineup[Math.min(lineup.length-1,Math.floor(elapsed/180*lineup.length))];
}
export function youtubePlaylistUrl(id){
  return typeof id==='string'&&/^PL[A-Za-z0-9_-]{10,80}$/.test(id)?'https://www.youtube.com/playlist?list='+id:null;
}
export function youtubeVideoUrl(id){
  return typeof id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(id)?'https://www.youtube.com/watch?v='+id:null;
}
export function youtubeSearchUrl(name){
  if(typeof name!=='string'||!name.trim())return null;
  const url=new URL('https://www.youtube.com/results');
  url.searchParams.set('search_query',name.trim());
  return url.href;
}
export function showcaseYoutubeUrl(lineup,config={}){
  const sorted=sanitizeShowcase(lineup);
  const ids=sorted.map(id=>config.videos?.[id]);
  if(!ids.length||lineup.length!==sorted.length||!ids.every(youtubeVideoUrl)||new Set(ids).size!==ids.length)return null;
  if(ids.length===1)return youtubeVideoUrl(ids[0]);
  return 'https://www.youtube.com/watch_videos?video_ids='+ids.join(',');
}

export function normalizeShowcaseSelection(lineup, source) {
  const ids=sanitizeShowcase(lineup);
  if(!Array.isArray(lineup)||ids.length!==lineup.length||!ids.length)return null;
  const manual=source?.manual===true,videos={},names={},models={};
  for(const id of ids){
    const v=source?.videos?.[id], raw=source?.names?.[id];
    if((!manual&&!youtubeVideoUrl(v))||typeof raw!=='string'||raw.length>120)return null;
    const name=raw.replace(/[\u0000-\u001f\u007f]/g,'').trim();
    if(!name)return null;
    if(!manual)videos[id]=v;
    names[id]=name;
    if(showcaseBand(source?.models?.[id]))models[id]=source.models[id];
  }
  return manual?{manual:true,names,models}:showcaseYoutubeUrl(ids,{videos})?{videos,names,models}:null;
}

export function nativeMediaHref(value,platform,help){
  if(!/Android/i.test(platform||''))return value;
  let url,fallback;
  try{url=new URL(value);fallback=new URL(help);}catch{return value;}
  if(url.protocol!=='https:'||url.username||url.password||url.port||!['https:','http:'].includes(fallback.protocol))return value;
  const youtube=['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(url.hostname);
  const spotify=url.hostname==='open.spotify.com';
  if(!youtube&&!spotify)return value;
  if(youtube&&url.hostname!=='youtu.be')url.hostname='www.youtube.com';
  fallback.searchParams.set('app',youtube?'youtube':'spotify');
  const app=youtube?'com.google.android.youtube':'com.spotify.music';
  return 'intent://'+url.host+url.pathname+url.search+'#Intent;scheme=https;action=android.intent.action.VIEW;package='+app+';S.browser_fallback_url='+encodeURIComponent(fallback.href)+';end';
}
export const externalMediaHref=value=>nativeMediaHref(value,globalThis.navigator?.userAgentData?.platform==='Android'?'Android':globalThis.navigator?.userAgent||'',new URL('./media-app-help.html',import.meta.url).href);
