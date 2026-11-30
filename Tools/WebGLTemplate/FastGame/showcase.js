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
  return Array.isArray(value)?Array.from(new Set(value.filter(id=>byId.has(id)))).slice(0,SHOWCASE_LIMIT):[];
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
export function showcaseYoutubeUrl(lineup,config={}){
  const sorted=sanitizeShowcase(lineup);
  const playlist=youtubePlaylistUrl(config.playlistId);
  if(playlist&&sorted.length===SHOWCASE_LIMIT&&sorted.every((id,i)=>id===SHOWCASE_BANDS[i].id))return playlist;
  const ids=sorted.map(id=>config.videos?.[id]);
  if(!ids.length||!ids.every(youtubeVideoUrl)||new Set(ids).size!==ids.length)return null;
  if(ids.length===1)return youtubeVideoUrl(ids[0]);
  return 'https://www.youtube.com/watch_videos?video_ids='+ids.join(',');
}
