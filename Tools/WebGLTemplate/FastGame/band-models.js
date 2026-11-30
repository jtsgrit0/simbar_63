import {catalog} from './catalog.js';

const FALLBACK_TRACKS=Object.freeze({track_001:'freewill',track_002:'julywantsmore',track_003:'julywantsmore',track_004:'freewill',track_005:'freewill'});
const FICTIONAL_STAGE_LIGHTS=Object.freeze({
  'silica-gel':{speed:1.1,intensity:1.03,colors:['#e2a76b','#7269bb','#8ec5c8','#c89cbb']},
  'se-so-neon':{speed:.74,intensity:.84,colors:['#e38175','#627fd2','#deb28a','#af8eb0']},
  hyukoh:{speed:.61,intensity:.76,colors:['#a9c599','#6c9893','#e6c48f','#80b3a5']},
  'the-black-skirts':{speed:.52,intensity:.84,colors:['#aa85cb','#e29bb4','#736fc0','#ac8ad4']}
});
export const fictionalStageLights=bandId=>FICTIONAL_STAGE_LIGHTS[bandId]||null;
const FICTIONAL_PLAY_FRAMES=[0,1,2,3,2,1];
const memberSeed=id=>{let hash=2166136261;for(const c of String(id))hash=Math.imul(hash^c.charCodeAt(0),16777619);return hash>>>0;};
// These are authored performance styles, rather than a claim about a song's BPM.
export function bandPerformanceProfile(state={},bandId=resolveBandId(catalog.playlists[state.playlist])){
  if(!Number.isInteger(state.owner)||state.owner<0||state.owner>2)return{speed:1,energy:1,jumpIntensity:0,legacy:true};
  const venueEnergy=[.95,1.2,.65][state.owner],gentle=bandId==='julywantsmore',energy=venueEnergy*(gentle?.78:1);
  const showcaseRate=fictionalStageLights(bandId)?1:{'the-fix':1.05,'the-volunteers':.86,polyamory:.98}[bandId];
  return{speed:showcaseRate?showcaseRate*(.82+energy*.18):energy,energy,jumpIntensity:showcaseRate||gentle||state.owner===2?0:state.owner===1?1.2:.55,legacy:false};
}
export function resolveBandId(track,manifest={}){
  const id=track?.trackId||track?.id;
  const declared=manifest.tracks?.find(entry=>entry.id===id)?.band;
  if(declared)return declared;
  const artist=String(track?.artist||'').toLowerCase().replace(/[^a-z]/g,'');
  if(artist.includes('freewill'))return'freewill';
  if(artist.includes('julywantsmore'))return'julywantsmore';
  return FALLBACK_TRACKS[id]||null;
}

// The four simulation actors keep their saved choreography. Additional guitar
// players are visual companions and follow that same stage departure and exit.
export function performingRoster(state={},manifest={}){
  const bandId=state.showcaseBandId||resolveBandId(catalog.playlists[state.playlist],manifest);
  const band=manifest.bands?.find(entry=>entry.id===bandId);
  if(!band)return[];
  const profile=bandPerformanceProfile(state,bandId);
  const setSpan=180/(state.journey?.showcaseLineup?.length||1);
  const secondsLeft=state.journey?.secondsLeft??0;
  const setAge=(180-secondsLeft)%setSpan;
  const setRemaining=setSpan-setAge;
  const changingSet=band.fictionalStage&&state.phase==='playing'&&secondsLeft>setRemaining+.01;
  return band.members.flatMap(member=>{
    const actor=state.actors?.find(entry=>entry.id===member.anchor&&entry.role==='band');
    const seed=memberSeed(member.id),variation=profile.legacy?{}:{performanceSpeed:profile.speed*(.96+(seed%11)/100),performancePhase:(seed%997)/997*3.1,performanceEnergy:profile.energy,jumpIntensity:profile.jumpIntensity};
    const entering=band.showcase&&state.phase==='playing'&&setAge>=0&&setAge<.95+member.row*.08
      ?Math.max(0,(setAge-member.row*.08)/.95):null;
    const exitSpan=.55+member.row*.08;
    const exit=changingSet&&setRemaining<exitSpan?1-Math.max(0,Math.min(1,(exitSpan-setRemaining)/.55)):null;
    const entryProgress=entering??exit;
    return actor&&actor.visible!==false?[{bandId,band,member,actor,id:member.id,role:member.role,row:member.row,extra:!!member.extra,entryProgress,
      stageFinale:band.showcase&&((changingSet&&setRemaining<1.4&&exit==null)||(state.phase==='playing'&&secondsLeft>0&&secondsLeft<=1.25)
        ||(state.phase==='closing'&&state.journey?.afterShow?.members?.some(m=>m.id===actor.id&&m.phase==='stage'))),...variation}]:[];
  });
}

export function performingAction(entry){
  const actor=entry.actor;
  if(entry.stageFinale&&!actor.moving)return'finale';
  if(entry.entryProgress!=null)return'walk';
  if(actor.moving||['walk','exit'].includes(actor.action))return'walk';
  if(actor.action==='perform')return'perform';
  if(!entry.extra&&['highfive','hug'].includes(actor.action))return actor.action;
  return'idle';
}

export function performingFrame(entry,manifest,seconds=0){
  const action=performingAction(entry),definition=manifest.actions?.find(value=>value.id===action);
  if(action==='finale')return{action,column:11};
  if(entry.band?.showcase&&action==='idle'&&entry.actor.stageLevel>=.9)return{action,column:0};
  const authored=entry.band?.fictionalStage&&action==='perform';
  const frames=authored?FICTIONAL_PLAY_FRAMES:definition?.frames?.length?definition.frames:[8];
  const fps=authored?entry.band.performanceFps:definition?.fps;
  const performanceTime=action==='perform'?seconds*(Number.isFinite(entry.performanceSpeed)?entry.performanceSpeed:1)+(Number.isFinite(entry.performancePhase)?entry.performancePhase:0):seconds;
  const at=definition?.progress?Math.min(frames.length-1,Math.floor(Math.max(0,Math.min(1,+entry.actor.actionProgress||0))*frames.length))
    :fps>0?Math.floor(performanceTime*fps+(entry.member.row||0))%frames.length:0;
  return{action,column:frames[at]};
}
