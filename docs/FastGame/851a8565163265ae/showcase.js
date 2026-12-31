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
export function sanitizeShowcase(value,source){
  if(source?.scheduled===true){
    if(!Array.isArray(value)||value.length<1||value.length>40)return [];
    return Array.from(new Set(value.filter(id=>typeof id==='string'&&/^scheduled-[a-z0-9-]{1,72}-(?:[1-9]|[1-3][0-9]|40)$/.test(id))));
  }
  return Array.isArray(value)?Array.from(new Set(value.filter(id=>typeof id==='string'&&(byId.has(id)||/^artist-[1-9]\d{0,6}$/.test(id))))).slice(0,SHOWCASE_LIMIT):[];
}
export function scheduledSelection(event){
  if(!event)return null;
  const acts=Array.isArray(event.acts)?event.acts.filter(a=>a&&typeof a.name==='string'&&a.name.trim()):[];
  const source=acts.length?acts:event.kind==='dj'?[{name:event.title}]:[];
  const lineup=source.map((_,i)=>'scheduled-'+event.id+'-'+(i+1));
  const names={},videos={},models={},times={};
  for(const [i,act] of source.entries()){
    const id=lineup[i];names[id]=act.name;videos[id]=act.videoId;times[id]=act.time;
    const known=SHOWCASE_BANDS.find(b=>[b.en,b.ko].some(n=>n.toLowerCase()===act.name.toLowerCase()));
    if(known)models[id]=known.id;
  }
  const selection=normalizeShowcaseSelection(lineup,{scheduled:true,event:{...event,version:1},names,videos,models,times,references:event.videos});
  return selection?{lineup,selection}:null;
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
  const ids=sanitizeShowcase(lineup,source);
  if(source?.scheduled===true){
    const event=source.event;
    const clean=(value,max=120)=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,max):'';
    if(!Array.isArray(lineup)||ids.length!==lineup.length||!ids.length||!event||event.version!==1||!/^[-a-z0-9]{1,72}$/.test(event.id)||!['ff','freebird','petsounds'].includes(event.venue)||!['live','dj'].includes(event.kind)||!/^\d{4}-\d{2}-\d{2}$/.test(event.date)||!clean(event.title))return null;
    const names={},videos={},models={},times={};
    for(const [i,id] of ids.entries()){
      if(id!=='scheduled-'+event.id+'-'+(i+1))return null;
      const name=clean(source.names?.[id]);if(!name)return null;names[id]=name;
      if(event.kind==='live'&&youtubeVideoUrl(source.videos?.[id]))videos[id]=source.videos[id];
      if(showcaseBand(source.models?.[id]))models[id]=source.models[id];
      if(clean(source.times?.[id],32))times[id]=clean(source.times[id],32);
    }
    const references=[];
    if(event.kind==='dj'&&Array.isArray(source.references))for(const row of source.references){
      if(references.length===5)break;
      if(youtubeVideoUrl(row?.videoId)&&clean(row?.name)&&!references.some(ref=>ref.videoId===row.videoId))references.push({name:clean(row.name),videoId:row.videoId,title:clean(row.title),role:clean(row.role,64)});
    }
    return {scheduled:true,event:{id:event.id,version:1,venue:event.venue,date:event.date,title:clean(event.title),kind:event.kind,selectionNote:clean(event.selectionNote,500),lineupPartial:event.lineupPartial===true,orderUnconfirmed:event.orderUnconfirmed===true},names,videos,models,times,references};
  }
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
