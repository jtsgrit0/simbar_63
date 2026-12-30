/* Presentation of the real room and real game actors. Render timestamps are ms.
 * The HUD-free venue plate is static art; live actor behavior and effects remain
 * in core.js. Employee movement, guest exit, paper debt and rewards are unchanged. */
import {ownerVenue,PET_VIP_SEATS} from './owner-venues.js';
import {audienceIdentity,authoredFrame,drawWholePatron,drawVipSeatedPatron} from './patron-models.js';
import {menuForOwner,venueOrderIconRects} from './petsounds-menu.js';
import {createSeasonalDecor,drawSeasonalLayer} from './seasonal-decor.js';
import {performingRoster,performingFrame,bandPerformanceProfile,fictionalStageLights} from './band-models.js';
const REF_W=960,REF_H=558,ORTHO=8.4;
const EYE=[13,21,-25],LOOK=[0,1.45,.15];
const unit=v=>{const n=Math.hypot(...v);return v.map(x=>x/n);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const FORWARD=unit(LOOK.map((n,i)=>n-EYE[i])),RIGHT=unit(cross([0,1,0],FORWARD)),UP=cross(FORWARD,RIGHT);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,Number.isFinite(+n)?+n:a));
const finite=(n,f=0)=>Number.isFinite(+n)?+n:f;
const ready=i=>i&&((i.complete&&i.naturalWidth>0)||(i.width>0&&i.height>0&&!('complete'in i)));
const hash=v=>{let n=2166136261;for(const c of String(v))n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0;};
const frozenPerformer=(actor,state)=>!!state.inspection?.freezePerformers&&['guest','seated','support','surfer','assisted'].includes(actor.role);
const rng=seed=>{let n=seed>>>0;return()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);};
const surface=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const petLoungeShirts={
  Beach:[[43,77,83],[55,126,128],[68,112,117],[71,140,135],[112,177,164]],
  Farmer:[[79,61,41],[139,103,57],[125,92,55],[160,119,70],[185,146,94]],
  Punk:[[69,44,64],[132,70,99],[111,58,87],[156,82,111],[181,111,137]]
};
const loungeShirtShades=[0x373847,0x54566d,0x514b64,0x655973,0x6f6883];
const loungeFrames=new WeakMap();
function petLoungeFrame(sheet,sx,sy,w,h,style){
  const shirt=petLoungeShirts[style];
  if(!shirt)return null;
  if(!loungeFrames.has(sheet))loungeFrames.set(sheet,new Map());
  const cache=loungeFrames.get(sheet),key=[sx,sy,w,h,style].join(':');
  if(!cache.has(key)){
    const canvas=surface(w,h),ctx=canvas.getContext('2d');
    ctx.drawImage(sheet,sx,sy,w,h,0,0,w,h);
    const pixels=ctx.getImageData(0,0,w,h),data=pixels.data;
    for(let i=0;i<data.length;i+=4){
      if(!data[i+3])continue;
      const shade=loungeShirtShades.indexOf((data[i]<<16)|(data[i+1]<<8)|data[i+2]);
      if(shade>=0){const [r,g,b]=shirt[shade];data[i]=r;data[i+1]=g;data[i+2]=b;}
    }
    ctx.putImageData(pixels,0,0);
    cache.set(key,canvas);
  }
  return cache.get(key);
}
const polygon=(c,points,color)=>{c.fillStyle=color;c.beginPath();points.forEach((p,i)=>i?c.lineTo(Math.round(p.x),Math.round(p.y)):c.moveTo(Math.round(p.x),Math.round(p.y)));c.closePath();c.fill();};
function ellipse(c,x,y,rx,ry,color){c.fillStyle=color;for(let row=-ry;row<=ry;row++){const w=Math.round(rx*Math.sqrt(Math.max(0,1-row*row/(ry*ry||1))));c.fillRect(Math.round(x-w),Math.round(y+row),w*2+1,1);}}
function hull(points){const p=points.slice().sort((a,b)=>a.x-b.x||a.y-b.y),turn=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);let low=[],high=[];for(const a of p){while(low.length>1&&turn(low.at(-2),low.at(-1),a)<=0)low.pop();low.push(a);}for(const a of p.reverse()){while(high.length>1&&turn(high.at(-2),high.at(-1),a)<=0)high.pop();high.push(a);}return low.slice(0,-1).concat(high.slice(0,-1));}

// Measured inside the cyan LED frame, leaving the authored truss and lamps intact.
export const PIXEL_LED_QUAD=Object.freeze([[665,117],[842,163],[842,230],[665,184]].map(Object.freeze));
export const PIXEL_LED_LAMPS=Object.freeze([[683,128],[735,140],[782,151],[822,162]].map(Object.freeze));
export const PIXEL_STAGE_LAMPS=Object.freeze([[643,121],...PIXEL_LED_LAMPS].map(Object.freeze));
export const PIXEL_STAGE_DECK=Object.freeze([[556,299],[612,242],[639,209],[854,266],[867,311],[789,373]].map(Object.freeze));
export function pixelLedCoverFit(imageWidth,imageHeight,quad=PIXEL_LED_QUAD){
  if(!(imageWidth>0&&imageHeight>0&&Number.isFinite(imageWidth)&&Number.isFinite(imageHeight)))return null;
  const [tl,tr,,bl]=quad,dx=tr[0]-tl[0],dy=tr[1]-tl[1],vx=bl[0]-tl[0],vy=bl[1]-tl[1];
  const planeWidth=Math.hypot(dx,dy),planeHeight=Math.hypot(vx,vy),scale=Math.min(planeWidth/imageWidth,planeHeight/imageHeight);
  const width=imageWidth*scale,height=imageHeight*scale;
  return{planeWidth,planeHeight,x:(planeWidth-width)/2,y:(planeHeight-height)/2,width,height,
    transform:[dx/planeWidth,dy/planeWidth,vx/planeHeight,vy/planeHeight,tl[0],tl[1]]};
}
export function pixelStageLightingActive(state={}){
  const journey=state.journey;
  return state.phase==='playing'&&!journey?.floorClosing&&!journey?.afterShow?.started&&!(Number.isFinite(journey?.secondsLeft)&&journey.secondsLeft<=0);
}
export function pixelStageLightingEnded(state={}){
  const journey=state.journey;
  return ['closing','results'].includes(state.phase)||!!journey?.floorClosing||!!journey?.afterShow?.started||journey?.session>0&&Number.isFinite(journey?.secondsLeft)&&journey.secondsLeft<=0;
}
export function pixelStageLightingProfile(state={}){
  const fictional=fictionalStageLights(state.showcaseBandId);
  if(fictional)return{...fictional,energy:fictional.intensity};
  const performance=bandPerformanceProfile(state);
  if(performance.legacy)return{speed:1,intensity:1,energy:1,colors:['#48d8ff','#ff50c9','#60dfff','#ffc16b']};
  const profiles=[
    {speed:.82,intensity:.78,colors:['#ffbb67','#e961a3','#58c9ca','#f3da83']},
    {speed:1.38,intensity:1.12,colors:['#50e7ff','#b366ff','#ff4da5','#83dfff']},
    {speed:.48,intensity:.52,colors:['#e9b675','#e89b7a','#a2c6c5','#f2d9a5']}
  ];
  const profile=profiles[state.owner],gentle=performance.energy/[.95,1.2,.65][state.owner];
  const level=clamp(state.visualPreview?.type==='upgrade'&&state.visualPreview.index===1?state.visualPreview.level??finite(state.upgrades?.[1])+1:state.upgrades?.[1],0,3);
  const event=state.visualPreview?.type==='event'?state.visualPreview.index:state.activeEvent;
  const colors=event===0?['#ffc877','#e994b8','#8ed6ce','#ffd9a2']:event===1?['#f456be','#8b82ff','#4ce7fc','#fa826b']:event===2?['#76f6c3','#d57dff','#ffce69','#7cdfff']:profile.colors;
  return{...profile,colors,speed:profile.speed*gentle,intensity:profile.intensity*(gentle<1?.86:1)*(1+level*.13),energy:performance.energy};
}

// Decorative fixtures follow the authored counter/stage/wall pixels. They do
// not introduce invisible navigation obstacles into the live audience floor.

const PET_UPGRADE_LAYOUT=Object.freeze({
  vip:Object.freeze({x:238,y:362,width:162,height:80,depth:430.5}),
  speakers:Object.freeze([Object.freeze({x:555,y:262,width:40,height:47,depth:310,accent:"cyan"}),Object.freeze({x:768,y:328,width:40,height:47,depth:376,accent:"magenta"})])
});

export function pixelVenueFeatures(state={}){
  const owner=clamp(state.owner,0,2),upgrades=Array.from({length:3},(_,i)=>clamp(state.upgrades?.[i],0,3)),preview=state.visualPreview;
  if(preview?.type==='upgrade'&&Number.isInteger(preview.index)&&preview.index>=0&&preview.index<3)upgrades[preview.index]=clamp(preview.level??upgrades[preview.index]+1,1,3);
  const anchors=[[[402,211,66,263],[892,308,76,308],[259,244,76,244]],[[252,213,64,308],[896,307,76,307],[111,351,76,351]],[[286,273,70,359],[859,304,76,304],[122,285,76,285]]][owner];
  const result=upgrades.flatMap((level,index)=>level?[{id:['draught','sound','vip'][index]+'-'+level,type:'upgrade',index,level,venue:ownerVenue(owner).key,x:anchors[index][0],y:anchors[index][1],size:anchors[index][2],depth:anchors[index][3],preview:preview?.type==='upgrade'&&preview.index===index}]:[]);
  if(owner===2){
    for(const feature of result){
      if(feature.index===1){
        feature.arrangement='pet-front-pa';feature.placements=PET_UPGRADE_LAYOUT.speakers;
        feature.x=feature.placements[0].x;feature.y=feature.placements[0].y;feature.depth=feature.placements[0].depth;
      }else if(feature.index===2){
        feature.arrangement='pet-vip-table';feature.placements=[PET_UPGRADE_LAYOUT.vip];
        feature.x=PET_UPGRADE_LAYOUT.vip.x;feature.y=PET_UPGRADE_LAYOUT.vip.y;feature.depth=PET_UPGRADE_LAYOUT.vip.depth;
      }
    }
  }
  const event=preview?.type==='event'?preview.index:state.activeEvent;
  // Use the gap beside the vocalist, clear of the right-hand floor monitor.
  // The wider banner sits slightly left; authored performers stay in front.
  const eventAnchor=[[717,350,316],[728,350,324],[707,342,309]][owner];
  if(Number.isInteger(event)&&event>=0&&event<3)result.push({id:['open-mic','rock-showcase','fan-festival'][event],type:'event',index:event,venue:ownerVenue(owner).key,x:eventAnchor[0]-(event===2?8:0),y:eventAnchor[1],size:event===2?88:76,depth:eventAnchor[2],preview:preview?.type==='event'});
  return result;
}

// Final alignment/ambient light belongs to the room, not the saved purchase.
// Small Y shears retain vertical stems and cabinet edges; FF uses real
// opposite-facing draught artwork rather than severely skewing the front view.
export function pixelVenueFeatureStyle(feature={}){
  if(feature.type!=='upgrade'&&feature.type!=='event')return null;
  const venue=feature.venue||'original';
  const palettes={freebird:'brightness(0.88) saturate(0.72) sepia(0.08)',ff:'brightness(0.80) saturate(0.68)',original:'brightness(0.86) saturate(0.76) sepia(0.04)'};
  const shearY=feature.type==='event'?[.12,.12,.16][feature.index]||0:feature.index===0?(venue==='ff'?-.12:.10):feature.index===1?.12:.22;
  return{shearY,filter:palettes[venue]||palettes.original};
}

// Quiet audience moods use standing idle drawings; only an occasional cheer
// borrows an authored raised-hand social pose. Pit drawings stay in the pit.
// Offsets are only a
// small body pose: collision paths, feet, orders and serving stay in core.js.
const formationIds=new Set(['slam','train','wall']);
const formationMoves=new Set(['walk','reach','slam','idle']);
const activeFormation=(actor,state)=>state.phase==='playing'&&!state.journey?.floorClosing&&!state.journey?.afterShow?.started&&
  actor.visible!==false&&!actor.drunkIncident&&actor.role==='guest'&&formationIds.has(actor.festivalFormation);

export function pixelFormationPose(actor={},state={},seconds=0){
  if(frozenPerformer(actor,state)||!activeFormation(actor,state))return null;
  const id=actor.festivalFormation,step=formationMoves.has(actor.festivalPose)?actor.festivalPose:'idle';
  const speed=clamp(finite(actor.animationSpeed,1),.5,1.5);
  const phase=(hash(actor.id)%997)/997*Math.PI*2,time=Math.max(0,finite(seconds))*speed+phase;
  const action=step==='slam'?'slam':step==='idle'?'idle':'walk';
  const bump=step==='slam'?Math.max(0,Math.sin(time*7.2)):0;
  const side=Math.sin(finite(actor.facing))*RIGHT[0]+Math.cos(finite(actor.facing))*RIGHT[2]>=0?1:-1;
  const contact=actor.festivalContact;
  const reach=id==='train'&&step==='reach'&&Number.isFinite(contact?.x)&&Number.isFinite(contact?.z)?contact:null;
  return {kind:'formation-'+id,formation:id,action,animationSeconds:time,speed,phase,
    sway:bump*side*.75,bob:-bump*.8,lean:bump*side*.075,lift:0,cheer:false,reach};
}

export function pixelTrainArmAnchors(follower,target,size=52){
  const dx=target?.x-follower?.x,dz=target?.y-follower?.y,len=Math.hypot(dx,dz);
  if(!Number.isFinite(len)||len<1||len>size*.78)return [];
  const forwardX=dx/len,forwardY=dz/len,acrossX=-forwardY,acrossY=forwardX;
  return [-1,1].map(side=>{
    const start={x:follower.x+acrossX*side*size*.1+forwardX*size*.045,y:follower.y-size*.60+acrossY*side*size*.055};
    const hand={x:target.x+acrossX*side*size*.071-forwardX*size*.07,y:target.y-size*.62+acrossY*side*size*.042};
    const elbow={x:(start.x+hand.x)/2+acrossX*side*1.3,y:(start.y+hand.y)/2+1.3};
    return {start,elbow,hand};
  });
}

export function pixelFestivalPose(actor={},state={},seconds=0){
  if(frozenPerformer(actor,state))return null;
  if(actor.drunkIncident)return null;
  const formation=pixelFormationPose(actor,state,seconds);if(formation)return formation;
  const carrying=actor.festivalAction==='surf'&&(actor.festivalSupport&&actor.festivalCarryTargetId&&actor.action==='support'||actor.festivalLead&&actor.festivalLiftReady&&actor.action==='surf'&&finite(actor.y)>.05);
  if(state.phase!=='playing'||state.journey?.floorClosing||state.journey?.afterShow?.started||actor.visible===false||(actor.moving&&!carrying)||!['guest','seated','support','surfer'].includes(actor.role))return null;
  if(['queue','return','arrive','to-stage','exit','escorted','walk'].includes(actor.action))return null;
  let id=actor.festivalRemaining>0?actor.festivalAction:null;
  if(!id&&actor.audienceVersion&&['horns','dance'].includes(actor.behavior))id=actor.behavior;
  if(!['slam','mosh','surf','jump','horns','airguitar','sing','encore','headbang','dance','skank','flash'].includes(id))return null;
  if(id==='skank'&&(actor.role!=='guest'||actor.seat||actor.waitingSeat))return null;
  const phase=finite(actor.behaviorPhase,(hash(actor.id)%997)/997*Math.PI*2),speed=clamp(finite(actor.animationSpeed,1),.5,1.5),time=Math.max(0,finite(seconds))*speed+phase;
  const base={kind:'festival-'+id,festivalAction:id,action:'idle',animationSeconds:time,speed,phase,sway:0,bob:0,lean:0,lift:0,cheer:false};
  // A waiting spectator keeps the authored bent-knee seat drawing. A real
  // departure changes role/path in the simulation before any standing pose.
  if(actor.role==='seated'){
    if(id==='skank')return null;
    return{...base,kind:'seated-'+id,sway:Math.sin(time*2)*.3,bob:Math.sin(time*3)*.25,lean:Math.sin(time*2)*.009,
      ...(id==='flash'?{phoneLight:true,phoneWave:Math.sin(time*2.3)}:{})};
  }
  if(id==='surf'){
    if(actor.festivalLead)return actor.festivalLiftReady&&finite(actor.y)>.05
      ?{...base,action:'surf',atlasAction:'surf',lean:Math.sin(time*2.2)*.025}
      :{...base,atlasAction:'horns',sway:Math.sin(time*1.8)*.25};
    if(actor.festivalSupport)return{...base,action:'support',bob:Math.sin(time*4)*.45};
    return{...base,atlasAction:'horns',sway:Math.sin(time*2)*.45};
  }
  if(id==='jump')return{...base,atlasAction:'horns',lift:Math.max(0,Math.sin(time*4.4))*7,lean:Math.sin(time*2.2)*.012};
  if(id==='mosh')return{...base,action:'mosh',sway:Math.sin(time*4)*2.1,bob:Math.cos(time*4)*.8,lean:Math.sin(time*4)*.045};
  if(id==='slam')return{...base,action:'slam',sway:Math.sin(time*3.6)*2.6,bob:Math.abs(Math.sin(time*3.6))*.4,lean:Math.sin(time*3.6)*.065};
  if(id==='dance')return{...base,atlasAction:id,sway:Math.sin(time*3)*.8,bob:Math.sin(time*6)*.3};
  if(id==='airguitar')return{...base,atlasAction:id,sway:Math.sin(time*2.8)*.6};
  if(id==='skank'){
    const step=Math.sin(time*6.4);
    return{...base,action:'walk',skankStep:step>=0?1:-1,skankKnee:Math.abs(step),skankArm:step,
      sway:Math.sin(time*3.2)*.65,bob:-Math.abs(step)*.5,lean:Math.sin(time*3.2)*.025};
  }
  if(id==='flash')return{...base,action:'highfive',frameOverride:0,phoneLight:true,phoneWave:Math.sin(time*2.3),sway:Math.sin(time*1.4)*.35};
  return{...base,atlasAction:id,sway:Math.sin(time*1.8)*.25};
}

export function pixelFestivalFrame(actor={},state={},seconds=0,manifest={}){
  const pose=pixelFestivalPose(actor,state,seconds),action=pose?.atlasAction,definition=manifest.actions?.[action];
  if(!definition)return null;
  const styles=manifest.styles||{},keys=Object.keys(styles),explicit=String(actor.styleKey||actor.modelKey||'').split('/').at(-1);
  const index=Number.isInteger(actor.slot)?actor.slot:hash(actor.id),style=styles[explicit]!=null?explicit:keys[((index%keys.length)+keys.length)%keys.length];
  const frames=definition.frames?.length?definition.frames:[0],at=Math.floor(pose.animationSeconds*(definition.fps||6))%frames.length;
  return{action,atlas:definition.atlas,column:frames[at],row:styles[style]??0,style,pose};
}

// Reuse the same wardrobe and four directional, hand-forward drawings. Quick
// guard/jab/recoil poses distinguish a scuffle from the slow social greeting;
// this changes presentation only, never saved feet or navigation coordinates.
export function pixelDrunkFightPose(actor={},state={},seconds=0){
  if(!['playing','closing'].includes(state.phase)||actor.visible===false||actor.drunkIncident!=='fight'||actor.action!=='fight'||frozenPerformer(actor,state))return null;
  const age=Number.isFinite(actor.fightElapsed)?Math.max(0,actor.fightElapsed):Math.max(0,finite(seconds));
  const phase=clamp(actor.fightIndex,0,4)*.73,time=age+phase,step=Math.floor(time*9)%6;
  return{kind:'fight',action:'highfive',animationSeconds:time,speed:1,phase,
    frameOverride:[0,1,2,1,0,2][step],sway:Math.sin(time*13)*1.3,
    bob:-Math.max(0,Math.sin(time*13))*.7,lean:Math.sin(time*13)*.055,lift:0,
    cheer:false,strike:step===1||step===5};
}

export function pixelAudiencePose(actor={},state={},seconds=0){
  if(frozenPerformer(actor,state))return{kind:'inspection',action:'idle',animationSeconds:0,speed:0,phase:0,sway:0,bob:0,lean:0,lift:0,cheer:false,frameOverride:0};
  const fight=pixelDrunkFightPose(actor,state,seconds);if(fight)return fight;
  const festival=pixelFestivalPose(actor,state,seconds);if(festival)return festival;
  let action=String(actor.action||'idle');
  if(action==='idle'&&['listen','sway','cheer','headbang'].includes(actor.behavior))action=actor.behavior;
  const base={action,animationSeconds:seconds,speed:1,phase:0,sway:0,bob:0,lean:0,cheer:false};
  if(!['listen','sway','cheer','headbang'].includes(action)||actor.moving)return base;
  const seed=hash(actor.id),speed=clamp(finite(actor.animationSpeed,1),.35,1.8),phase=((finite(actor.behaviorPhase,(seed%997)/997*Math.PI*2)%(Math.PI*2))+Math.PI*2)%(Math.PI*2),time=Math.max(0,finite(seconds))*speed+phase;
  const pose={...base,kind:action,action:'idle',speed,phase};
  if(action==='listen')return{...pose,animationSeconds:time*.36,lean:Math.sin(time*.8)*.012};
  if(action==='sway')return{...pose,animationSeconds:time*.58,sway:Math.sin(time*1.6)*.8,bob:Math.sin(time*1.6+.4)*.25,lean:Math.sin(time*1.6)*.025};
  if(action==='headbang')return{...pose,animationSeconds:time*1.28,sway:Math.sin(time*3.8)*.25,bob:Math.max(0,Math.sin(time*5.2))*1.1,lean:Math.sin(time*5.2)*.04};
  const cycle=time%8.4,cheer=cycle>6.9,progress=clamp((cycle-6.9)/1.5,0,1);
  return{...pose,action:cheer?'highfive':'idle',animationSeconds:time*.95,sway:Math.sin(time*1.8)*.35,bob:cheer?-Math.sin(progress*Math.PI)*.7:0,lean:Math.sin(time*2.1)*.015,cheer,frameOverride:cheer?Math.min(3,Math.floor(progress*4)):null};
}
export const PIXEL_PAPER_COLORS=Object.freeze(['#ff6fa9','#62e2ed','#ffe17c','#b9a0ff']);
export function pixelGroundPaper(floor={}){
  const remaining=floor.litter>0?clamp(1-finite(floor.cleaned)/floor.litter,0,1):0;
  const counts=[Math.ceil(Math.min(64,Math.max(0,finite(floor.confettiThrows))*24)*remaining),Math.ceil(Math.min(40,Math.max(0,finite(floor.tissueThrows))*16)*remaining)];
  if(!counts[0]&&!counts[1])return[];
  const random=rng(44091),marks=[];
  for(let i=0;i<104;i++){
    const kind=i<64?0:1,index=kind?i-64:i,x=2.1+random()*7,z=-4.6+random()*5.4;
    if(index<counts[kind])marks.push({kind,index,x,z,color:kind?'#e8e2d5':PIXEL_PAPER_COLORS[index%4]});
  }
  return marks;
}
export function pixelPaperBurst(event={}){
  const kind=event.kind===1?1:0,random=rng((3917+finite(event.serial)*97+(kind?7001:0))>>>0),out=[];
  for(let i=0;i<(kind?28:56);i++)out.push({kind,index:i,x:3+random()*5,z:2.75+random()*.65,y:2.6+random()*1.6,
    vx:(random()-.5)*1.4,vz:-.65-random()*1.15,vy:(kind?.5:1)+random()*(kind?.8:1.2),phase:random()*Math.PI*2,age:0,
    color:kind?'#fff7e8':PIXEL_PAPER_COLORS[i%4]});
  return out;
}

// The four views are actual drawings. Mirroring a front view cannot create a back.
export function pixelDirection(dx,dz){
  const right=RIGHT[0]*dx+RIGHT[2]*dz,back=UP[0]*dx+UP[2]*dz;
  return(back>=0?'B':'F')+(right>=0?'R':'L');
}
export function pixelFacing(actor,role,action,state={}){
  if(actor.drunkIncident==='fight'){
    const partner=state.actors?.find(a=>a.id===actor.fightPartner);
    if(partner)return pixelDirection(partner.x-finite(actor.x),partner.z-finite(actor.z));
  }
  if(activeFormation(actor,state)&&Number.isFinite(actor.facing))return pixelDirection(Math.sin(actor.facing),Math.cos(actor.facing));
  if(role==='barseated')return'BR';
  if(role==='seated'&&actor.waitingSeat)return pixelDirection(Math.sin(finite(actor.facing)),Math.cos(finite(actor.facing)));
  if(role==='seated'&&state.owner===2&&PET_VIP_SEATS[actor.seatId])return PET_VIP_SEATS[actor.seatId].direction;
  if(role==='seated')return Number(String(actor.id).split('-').at(-1))<4?'FL':'BR';
  const target=(x,z)=>pixelDirection(x-finite(actor.x),z-finite(actor.z));
  if(['highfive','hug','aftershow-wait'].includes(action)&&actor._partner){
    const partner=state.actors?.find(a=>a.id===actor._partner);if(partner)return target(partner.x,partner.z);
  }
  if(['singer','guitarist','bassist','drummer'].includes(role)&&['perform','idle'].includes(action)&&!actor.afterShowPhase)return target(5.75,-1.25);
  if(action==='mosh')return pixelDirection(-(finite(actor.z)+1.25),finite(actor.x)-5.75);
  if(action==='slam')return target(5.75,-1.25);
  if(action==='support'){
    const surfer=actor.festivalSupport
      ?state.actors?.find(a=>actor.festivalCarryTargetId?a.id===actor.festivalCarryTargetId:a.festivalLead)
      :state.actors?.find(a=>a.id==='crowd-surfer');
    return target(surfer?.x??6,surfer?.z??-4.25);
  }
  if(action==='queue'){
    const employee=state.actors?.find(a=>a.id===([0,1].includes(state.owner)?'bartender':'server'))||state.actors?.find(a=>a.id==='bartender');
    return target(employee?.x??-4.2,employee?.z??-.565);
  }
  const employee=['bartender','server'].includes(role)||actor.id?.startsWith('hired-');
  if(employee&&state.owner===0&&!actor.moving&&['idle','serve'].includes(action))return pixelDirection(0,-1);
  if(employee&&state.owner===1&&!actor.moving&&['idle','serve'].includes(action))return pixelDirection(1,0);
  if(employee&&!actor.moving&&['idle','serve'].includes(action)&&finite(actor.x)<-1.35&&finite(actor.z)>-1.5&&finite(actor.z)<.5)return'FL';
  if(!actor.moving&&role==='guest'&&(action==='idle'||['listen','sway','cheer','headbang'].includes(actor.action)||['listen','sway','cheer','headbang'].includes(actor.behavior)))return target(5.5,2.7);
  const facing=finite(actor.facing);return pixelDirection(Math.sin(facing),Math.cos(facing));
}

export function pixelStyle(actor,entry,meta={}){
  const explicit=actor.styleKey||actor.modelKey||meta.actorStyles?.[actor.id]||entry.style;
  const aliases=meta.styleAliases||{};
  if(explicit){const raw=String(explicit).split('/').at(-1),key=aliases[raw]||raw;if(!entry.variantStyles||entry.variantStyles[key]!=null)return key;}
  const styles=entry.styles||Object.keys(entry.variantStyles||{});
  if(!styles.length)return null;
  const number=Number(String(actor.id).split('-').at(-1));
  const index=Number.isInteger(actor.slot)?actor.slot:Number.isFinite(number)?number:hash(actor.id);
  return styles[((index%styles.length)+styles.length)%styles.length];
}

// A brief, staggered jump is presentation only. The gameplay positions and the
// grounded contact shadow continue to use the real stage floor throughout.
export function pixelBandJump(role,action,seconds,active=true,intensity=1){
  if(!active||!(intensity>0)||action!=='perform'||!['guitarist','bassist'].includes(role))return null;
  const phase=(Math.max(0,seconds)+(role==='bassist'?2.6:0))%10.4;
  if(phase<8.9||phase>=9.9)return null;
  const progress=phase-8.9,air=Math.max(0,Math.sin(clamp((progress-.125)/.75,0,1)*Math.PI));
  return{frame:Math.min(7,Math.floor(progress*8)),lift:Math.round(air*7*intensity),shadow:1-air*.32*Math.min(1.2,intensity)};
}

// Orders are the source of truth: serving, expiration or closing removes the
// bubble on the next painted frame, without a separate presentation timer.
export function pixelPendingOrders(state={}){
  if(state.phase!=='playing')return[];
  const actors=new Map((state.actors||[]).filter(a=>a.visible!==false).map(a=>[a.id,a])),seen=new Set();
  const menu=menuForOwner(state.owner);
  return(state.orders||[]).flatMap(order=>{
    const actor=actors.get(order.id),item=order.item;
    if(!actor||seen.has(order.id)||!Number.isInteger(item)||item<0||!menu[item])return[];
    seen.add(order.id);return[{actor,item}];
  });
}

export function pixelOrderBubbleLayout(actor,point,meta={}){
  const role=actor.role==='seated'&&actor.id?.startsWith('bar-seat-')?'barseated':actor.role;
  const entry=meta.roles?.[role]||meta.roles?.guest||{},action=entry.actions?.[actor.moving?'walk':actor.action]||{};
  const height=action.drawHeight||entry.drawHeight||meta.drawHeight||40;
  const frameHeight=action.cropHeight||entry.cropHeight||action.frameHeight||entry.frameHeight||meta.frameHeight||64;
  const footY=action.footY??entry.footY??meta.footY??frameHeight;
  const headOffset=Math.round(footY*height/frameHeight)-4;
  const width=32,bodyHeight=28,tail=4;
  return{x:Math.round(point.x-width/2),y:Math.round(point.y-headOffset-3-tail-bodyHeight),width,height:bodyHeight,tail};
}

// The card and its short tail move together with the customer's head.
export function pixelOrderBubblePlacements(state,pointFor,meta={}){
  return pixelPendingOrders(state).map(order=>{
    const base=pixelOrderBubbleLayout(order.actor,pointFor(order.actor),meta);
    const tipX=base.x+base.width/2,tipY=base.y+base.height+base.tail;
    return{...order,...base,tipX,tipY,neckX:tipX};
  });
}

export function createWorld(canvas,{assets={},getState=()=>({})}={}){
  const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw new Error('A 2D game canvas is required.');
  if(!ready(assets.venue))throw new Error('The detailed room artwork must finish loading before the game starts.');
  if(!assets.spriteMeta?.roles?.guest)throw new Error('The pixel character atlas metadata is missing.');
  if(!assets.spriteMeta.atlases&&!ready(assets.sprites))throw new Error('The pixel character artwork must finish loading before the game starts.');
  for(const key of Object.keys(assets.spriteMeta.atlases||{}))if(!ready(assets.atlases?.[key]))throw new Error('The '+key+' character atlas must finish loading before the game starts.');
  const originalVenue=assets.venue,originalVenueMeta=assets.venueMeta;
  const seasonal=createSeasonalDecor(canvas.ownerDocument);
  const selectVenue=state=>{const key=ownerVenue(state.owner).key;assets.venue=assets.venues?.[key]||originalVenue;assets.venueMeta=assets.venueMetas?.[key]||originalVenueMeta;};
  const particles=[],seenEffects=new Set();
  let width=960,height=558,backingX=1,backingY=1,offsetX=0,offsetY=0,cssW=960,cssH=558,last=null,seconds=0,night=null,observedFloor,city=null,citySource=null,cityVenue=null,cityCover=null,cityX=null,cityY=null,occluders=[],propLayers=[],plate=null,layerMeta=null,destroyed=false;
  const project=(x,z,y=0)=>{
    const calibration=assets.venueMeta?.projection;
    if(calibration){const {origin,xAxis,zAxis,yAxis}=calibration;return{x:origin[0]+x*xAxis[0]+z*zAxis[0]+y*yAxis[0],y:origin[1]+x*xAxis[1]+z*zAxis[1]+y*yAxis[1]};}
    const position=[x-EYE[0],y-EYE[1],z-EYE[2]],scale=REF_H/(2*ORTHO);
    return{x:REF_W/2+dot(position,RIGHT)*scale,y:REF_H/2-dot(position,UP)*scale};
  };
  const seatMeta=a=>assets.venueMeta?.seatedActors?.[a.seatId||a.id]||(assets.venueMeta===originalVenueMeta?PET_VIP_SEATS[a.seatId]:null);
  const seatFor=a=>a.role==='seated'&&!a.moving&&(['idle','sit','drink','listen','sway','cheer'].includes(a.action||'idle')||a.action==='aftershow-wait'&&(!a.layout||a.layout==='original'))?seatMeta(a):null;
  const actorOffset=a=>{
    const seat=seatFor(a);
    if(seat){const ground=project(finite(a.x),finite(a.z));return{x:seat.feet[0]-ground.x,y:seat.feet[1]-ground.y};}
    if(a._seatExitOrigin&&seatMeta(a)){
      const origin=a._seatExitOrigin,ground=project(finite(origin.x),finite(origin.z)),feet=seatMeta(a).feet;
      const weight=1-clamp(Math.hypot(finite(a.x)-finite(origin.x),finite(a.z)-finite(origin.z)),0,1);
      if(weight>0)return{x:(feet[0]-ground.x)*weight,y:(feet[1]-ground.y)*weight};
    }
    const offset=assets.venueMeta?.actorOffsets?.[a.id]||[0,0],region=assets.venueMeta?.barRegion;
    const employee=['bartender','server'].includes(a.role)||a.id?.startsWith('hired-');
    let weight=employee&&region&&a.z>=region.zMin&&a.z<=region.zMax?clamp((region.xMax-a.x)/region.xFade,0,1):0;
    if(weight&&region.boundedX)weight*=clamp((a.x-region.xMin)/Math.max(.01,region.xFade),0,1);
    if(weight&&region.zFade>0)weight*=clamp((a.z-region.zMin)/region.zFade,0,1)*clamp((region.zMax-a.z)/region.zFade,0,1);
    const stageWeight=a.role==='band'&&Number.isFinite(a.stageLevel)?clamp(a.stageLevel,0,1):1;
    const stageFoot=a.role==='band'&&assets.venueMeta?.bandStageFeet?.[a.id];
    if(stageFoot){const home=project(finite(a.homeX,a.x),finite(a.homeZ,a.z),finite(a.homeY));return{x:(stageFoot[0]-home.x)*stageWeight,y:(stageFoot[1]-home.y)*stageWeight};}
    const elevation=finite(assets.venueMeta?.stageElevationPixels)*(a.role==='band'?stageWeight:0);
    return{x:offset[0]*stageWeight+(region?.offset?.[0]||0)*weight,y:offset[1]*stageWeight+(region?.offset?.[1]||0)*weight-elevation};
  };
  const actorPoint=(a,y=0)=>{const p=project(finite(a.x),finite(a.z),y),o=actorOffset(a);return{x:p.x+o.x,y:p.y+o.y};};
  // The rear booth guests pass behind the tall end of the shelf before
  // reaching the right-hand aisle. Clip only their moving exit sprites at the
  // shelf's right edge, so the person emerges progressively rather than
  // appearing above the shelf. Seated guests and other actors are unchanged.
  const behindRearShelf=(actor,state)=>{
    if(state.owner!==2||state.phase!=='closing'||actor.role==='seated'||!/^lounge-[0-3]$/.test(actor.id||''))return false;
    const item=state.journey?.afterShow?.audience?.find(entry=>entry.id===actor.id);
    return !!actor._rearExitActive||!!(item?.phase==='exit'&&Array.isArray(item.egress)&&item.egressAt<item.egress.length);
  };
  const modelRoster=state=>assets.bandModels?performingRoster(state,assets.bandModels):[];
  function modelPoint(entry){
    const p=actorPoint(entry.actor,finite(entry.actor.y));
    if(entry.entryProgress!=null){
      const approach=1-entry.entryProgress;
      p.x-=30*approach;
      p.y-=11*approach;
    }
    if(!entry.extra)return p;
    const member=entry.member,feet=assets.venueMeta?.bandStageFeet||{};
    const from=feet[member.from],to=feet[member.to],parent=feet[member.anchor];
    const weight=Number.isFinite(entry.actor.stageLevel)?clamp(entry.actor.stageLevel,0,1):1;
    const stage=from&&to&&parent?{x:from[0]+(to[0]-from[0])*member.mix-parent[0],y:from[1]+(to[1]-from[1])*member.mix-parent[1]}:{x:0,y:0};
    return{x:p.x+(stage.x+(member.stageOffset?.x||0))*weight+(member.floorOffset?.x||0)*(1-weight),
      y:p.y+(stage.y+(member.stageOffset?.y||0))*weight+(member.floorOffset?.y||0)*(1-weight)};
  }
  function drawBandModel(entry,state){
    const manifest=assets.bandModels,sheet=assets.bandAtlases?.[entry.bandId];
    if(!ready(sheet))throw new Error('Missing performing band atlas: '+entry.bandId);
    const {action,column}=bandFrame(entry,state),p=modelPoint(entry),active=['playing','closing'].includes(state.phase)&&!frozenPerformer(entry.actor,state);
    const jump=entry.jumpIntensity?pixelBandJump(entry.role,action,seconds*(entry.performanceSpeed||1)+(entry.performancePhase||0),active,entry.jumpIntensity):null;
    const fw=manifest.frameWidth||64,fh=manifest.frameHeight||64,dh=entry.member.drawHeight||manifest.drawHeight||54,dw=entry.member.drawWidth||manifest.drawWidth||dh;
    if(entry.role!=='drummer'||!['perform','finale'].includes(action))ellipse(ctx,p.x,p.y+1,Math.round(4*(jump?.shadow||1)),1,'#16182360');
    ctx.drawImage(sheet,column*fw,entry.row*fh,fw,fh,Math.round(p.x-(manifest.footX??32)*dw/fw),Math.round(p.y-(manifest.footY??60)*dh/fh-(jump?.lift||0)),dw,dh);
  }
  function bandFrame(entry,state){
    if(frozenPerformer(entry.actor,state))return{action:'idle',column:entry.band.showcase&&entry.actor.stageLevel>=.9?0:assets.bandModels.actions?.find(a=>a.id==='idle')?.frames?.[0]??8};
    return performingFrame(entry,assets.bandModels,seconds);
  }
  function resize(){const b=canvas.getBoundingClientRect();cssW=Math.max(1,b.width);cssH=Math.max(1,b.height);const portrait=cssW<760&&cssH>cssW;
    width=portrait?REF_W:Math.max(160,Math.min(2304,Math.round(REF_H*cssW/cssH)));height=portrait?Math.round(REF_W*cssH/cssW):REF_H;
    offsetX=(width-REF_W)/2;offsetY=portrait?Math.round(Math.min(125,cssH*.16)*height/cssH):0;
    // Live rooms use the full authored height. The HUD may overlap the stage;
    // keep the playable floor visible rather than fitting the room beside it.
    const live=['guide','playing','closing'].includes(canvas.parentElement?.dataset?.phase);
    const console=canvas.parentElement?.querySelector('.live-console'),consoleBox=console?.getBoundingClientRect();
    if(live&&!portrait){
      // Favor the left floor on wider phones while keeping the room uniformly
      // scaled and all actor/prop coordinates in the same camera transform.
      const leftMargin=Math.round(width*.06)-28;
      offsetX=Math.min(offsetX,Math.max(0,leftMargin));
    }else if(!portrait&&cssW>=cssH&&consoleBox?.width>0){
      const right=consoleBox.left-b.left-16,currentRight=(932+offsetX)*cssW/width;
      if(currentRight>right){const roomWidth=904*cssH/REF_H,available=Math.max(200,right-24),fit=Math.min(1,available/roomWidth);
        height=Math.round(REF_H/fit);width=Math.round(height*cssW/cssH);offsetX=(right-Math.min(roomWidth,available)/2)*width/cssW-480;offsetY=(height-REF_H)/2;}
    }
    const compactTouch=cssW<=1024&&globalThis.matchMedia?.('(pointer: coarse)').matches;
    // Never downsample the authored live room or sprite pixels. Keep nearest
    // filtering and a full native-pixel backing store on mobile as well.
    const scale=live?1:compactTouch?Math.min(1,Math.sqrt(520000/(width*height))):1;
    const outputW=Math.max(1,Math.round(width*scale)),outputH=Math.max(1,Math.round(height*scale));
    backingX=outputW/width;backingY=outputH/height;
    if(canvas.width!==outputW||canvas.height!==outputH){canvas.width=outputW;canvas.height=outputH;city=null;}ctx.imageSmoothingEnabled=false;}
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
  canvas.style.imageRendering='pixelated';
  function background(state){
    const image=assets.backdrops?.[ownerVenue(state.owner).key]||assets.seoul;
    const cover=state.showcaseBandId?null:assets.albumCovers?.[state.playlist],x=Math.round(offsetX),y=offsetY;
    if(!city||citySource!==image||cityVenue!==assets.venue||cityCover!==cover||cityX!==x||cityY!==y){
      citySource=image;cityVenue=assets.venue;cityCover=cover;cityX=x;cityY=y;
      city=surface(canvas.width,canvas.height);
      const c=city.getContext('2d');c.scale(backingX,backingY);c.imageSmoothingEnabled=false;c.fillStyle='#10121e';c.fillRect(0,0,width,height);
      if(ready(image)){
        const s=Math.max(width/image.width,height/image.height);
        c.drawImage(image,Math.round((width-image.width*s)/2),Math.round((height-image.height*s)/2),Math.round(image.width*s),Math.round(image.height*s));
      }
      c.save();c.translate(x,y);c.drawImage(assets.venue,0,0,REF_W,REF_H);
      albumCover(c,state);c.restore();
    }
    ctx.drawImage(city,0,0,width,height);
  }
  function boxMask(x0,x1,z0,z1,h){return hull([project(x0,z0),project(x1,z0),project(x1,z1),project(x0,z1),project(x0,z0,h),project(x1,z0,h),project(x1,z1,h),project(x0,z1,h)]);}
  function roomLayers(){
    if(plate===assets.venue&&layerMeta===assets.venueMeta)return;plate=assets.venue;layerMeta=assets.venueMeta;occluders=[];propLayers=[];
    for(const prop of assets.venueMeta?.props||[]){
      const image=assets.propImages?.[prop.asset];if(!ready(image))throw new Error('Missing venue furniture: '+prop.asset);
      const point=project(prop.x,prop.z),x=Math.round(point.x-prop.footX),y=Math.round(point.y-prop.footY);
      propLayers.push({image,x,y,width:prop.drawWidth,height:prop.drawHeight,depth:point.y+finite(prop.depthOffset)});
    }
    const supplied=assets.venueMeta?.occluders;
    const bar=Array.from({length:8},(_,i)=>{const x0=-9.95+i*1.09,x1=x0+1.1;return{points:boxMask(x0,x1,-2.35,-.88,1.48),worldX:(x0+x1)/2,worldZ:-2.35};});
    const boxes=(assets.venueMeta?.occluderBoxes||[]).map(({x0,x1,z0,z1,height,worldX=(x0+x1)/2,worldZ=z0})=>({points:boxMask(x0,x1,z0,z1,height),worldX,worldZ}));
    const rearExit=assets.venueMeta?.seatedActors?.['lounge-0']?[{points:[[185,140],[427,207],[427,299],[185,232]],actors:['lounge-0','lounge-1','lounge-2','lounge-3'],rearExit:true}]:[];
    const layers=[...(supplied||bar),...boxes,...rearExit];
    for(const layer of layers){if(!layer.points?.length)continue;const p=layer.points.map(p=>Array.isArray(p)?{x:p[0],y:p[1]}:p),xs=p.map(v=>v.x),ys=p.map(v=>v.y),left=Math.floor(Math.min(...xs)),top=Math.floor(Math.min(...ys)),w=Math.ceil(Math.max(...xs))-left+1,h=Math.ceil(Math.max(...ys))-top+1;if(w<=0||h<=0)continue;const mask=surface(w,h),c=mask.getContext('2d');c.imageSmoothingEnabled=false;c.translate(-left,-top);c.beginPath();p.forEach((v,i)=>i?c.lineTo(Math.round(v.x),Math.round(v.y)):c.moveTo(Math.round(v.x),Math.round(v.y)));c.closePath();c.clip();c.drawImage(plate,0,0,REF_W,REF_H);occluders.push({image:mask,x:left,y:top,points:p,stage:left+w>556&&left<867&&top+h>209&&top<373,actors:layer.actors||null,rearExit:!!layer.rearExit,depth:Number.isFinite(layer.depth)?layer.depth:project(layer.worldX||0,layer.worldZ||0).y});}
  }
  function atlasFrame(actor,role,action,frame,state,frameOverride=null,animationSeconds=seconds){
    const meta=assets.spriteMeta||{};
    let entry=meta.roles?.[role]??meta.roles?.[actor.role]??meta.roles?.guest??meta.roles?.default;
    if(entry==null)return null;if(typeof entry==='number')entry={row:entry};
    const loungeStyle=state.owner===2&&role==='seated'&&actor.petWardrobeVersion?actor.styleKey:null;
    const style=loungeStyle?'Casual':pixelStyle(actor,entry,meta);
    let selected=entry.actions?.[action]||entry.actions?.[['dance','mosh','slam','support'].includes(action)?'dance':action==='walk'?'walk':action==='clean'?'clean':'idle']||entry;
    if(selected.preserveStyle&&selected.variantStyles&&selected.variantStyles[style]==null)selected=entry;
    const phase=['playing','closing'].includes(state.phase),fps=finite(selected.fps||entry.fps);
    if(fps>0)frame=phase?Math.floor(animationSeconds*fps+(action==='perform'?0:hash(actor.id)%4)):0;
    if(selected.progressFrames){
      const count=selected.frameCount||selected.frameColumns?.length||8;
      frame=Math.min(count-1,Math.floor(clamp(actor.actionProgress,0,1)*count));
    }
    if(frameOverride!=null)frame=frameOverride;
    const atlasFrames=selected.atlasFrames||entry.atlasFrames;
    const atlasKey=(atlasFrames?.length?atlasFrames[frame%atlasFrames.length]:null)||selected.atlas||entry.atlas||meta.defaultAtlas||'animation',definition=meta.atlases?.[atlasKey]||{},sheet=assets.atlases?.[atlasKey]||(!meta.atlases?assets.sprites:null);
    if(!ready(sheet))throw new Error('Missing pixel character atlas: '+atlasKey);
    const layout={...meta,...definition,...entry,...selected},fw=layout.frameWidth||64,fh=layout.frameHeight||64,columns=layout.columns||Math.max(1,Math.floor(sheet.width/fw));
    const direction=selected.direction||entry.direction||pixelFacing(actor,role,action,state);
    const rowFor=value=>value.variantStyles?.[style]??(value.variantRows?.length?value.variantRows[hash(actor.id)%value.variantRows.length]:value.row);
    const ownRow=selected!==entry?rowFor(selected):undefined;
    let row=selected.directionRows?.[direction]??entry.directionRows?.[direction]??selected.rows?.[direction]??ownRow??rowFor(entry)??0;
    row+=(selected.directionRowOffsets||entry.directionRowOffsets||definition.directionRowOffsets)?.[direction]||0;
    const directionColumns=selected.directionColumns||entry.directionColumns||definition.directionColumns,directionalColumn=directionColumns?.[direction];
    const frameColumns=selected.frameColumns||entry.frameColumns;
    let frames=selected.frames||entry.frames||columns,col=directionalColumn!=null?(Array.isArray(directionalColumn)?directionalColumn[frame%directionalColumn.length]:directionalColumn):frameColumns?.length?frameColumns[frame%frameColumns.length]:(selected.column||0)+frame%Math.max(1,Math.min(frames,columns));
    if(Array.isArray(selected.rects)){const r=selected.rects[frame%selected.rects.length];return{sheet,sx:r[0],sy:r[1],sw:r[2],sh:r[3],flip:false,meta:layout,entry:layout,direction,style,atlasKey};}
    if(row<0||col<0||col>=columns||(row+1)*fh>sheet.height)throw new Error('Pixel character atlas frame is out of bounds.');
    const sh=layout.cropHeight||fh,recolored=loungeStyle&&petLoungeFrame(sheet,col*fw,row*fh,fw,sh,loungeStyle);
    return{sheet:recolored||sheet,sx:recolored?0:col*fw,sy:recolored?0:row*fh,sw:fw,sh,flip:false,meta:layout,entry:layout,direction,style:loungeStyle||style,atlasKey};
  }
  function festivalAtlasFrame(actor,state){
    const manifest=assets.festivalModels;if(!manifest)return null;
    const selected=pixelFestivalFrame(actor,state,seconds,manifest);if(!selected)return null;
    const definition=manifest.actions[selected.action],layout={...manifest,...manifest.atlases?.[selected.atlas],...definition};
    const sheet=assets.festivalAtlases?.[selected.atlas];if(!ready(sheet))throw new Error('Missing festival audience atlas: '+selected.atlas);
    const fw=manifest.frameWidth||64,fh=manifest.frameHeight||64;
    return{sheet,sx:selected.column*fw,sy:selected.row*fh,sw:fw,sh:fh,flip:false,meta:layout,entry:layout,style:selected.style,atlasKey:'festival-'+selected.atlas};
  }
  // Reassemble the existing four-direction walking artwork rather than
  // recolouring or replacing the audience. Alternate the two lower limbs and
  // the existing bent-arm portions while the head, torso and feet stay rooted
  // to the same projected actor position used by navigation and shadows.
  function drawSkankFrame(atlas,dx,dy,dw,dh,pose){
    const sw=atlas.sw,sh=atlas.sh,head=Math.round(sh*.34),hip=Math.round(sh*.66),middle=Math.round(sw/2),left=Math.round(sw*.375),right=Math.round(sw*.625);
    const piece=(x,y,w,h,offsetX=0,offsetY=0)=>{
      const x0=Math.round(dx+x*dw/sw)+offsetX,y0=Math.round(dy+y*dh/sh)+offsetY;
      const x1=Math.round(dx+(x+w)*dw/sw)+offsetX,y1=Math.round(dy+(y+h)*dh/sh)+offsetY;
      ctx.drawImage(atlas.sheet,atlas.sx+x,atlas.sy+y,w,h,x0,y0,x1-x0,y1-y0);
    };
    const lift=Math.round(8*pose.skankKnee),forward=Math.round(2*pose.skankKnee);
    piece(0,hip,middle,sh-hip,pose.skankStep<0?-forward:0,pose.skankStep<0?-lift:0);
    piece(middle,hip,sw-middle,sh-hip,pose.skankStep>0?forward:0,pose.skankStep>0?-lift:0);
    const arm=(x,w,pivot,rotation)=>{
      const x0=Math.round(dx+pivot*dw/sw),y0=Math.round(dy+head*dh/sh);
      ctx.save();ctx.translate(x0,y0);ctx.rotate(rotation);ctx.translate(-x0,-y0);piece(x,head,w,hip-head);ctx.restore();
    };
    arm(0,left+2,left,pose.skankArm*.16);
    arm(right-2,sw-right+2,right,-pose.skankArm*.16);
    piece(left,head,right-left,hip-head);
    piece(0,0,sw,head);
  }
  // Local, softly stepped pixel light: each actual phone stays beside its
  // owner and participates in the same room depth ordering as that person.
  function drawPhoneLight(actor,role,action,pose,size,state){
    const side=pixelFacing(actor,role,action,state).endsWith('R')?1:-1;
    const x=Math.round(side*(10+pose.phoneWave*2)),y=-Math.round(size*.72)+Math.round(pose.phoneWave);
    if(actor.role==='seated'){
      const sx=side*6,sy=-Math.round(size*.48),steps=Math.max(1,Math.abs(y+3-sy));
      ctx.fillStyle='#d2a98b';
      for(let i=0;i<=steps;i++)ctx.fillRect(Math.round(sx+(x-sx)*i/steps),Math.round(sy+(y+3-sy)*i/steps),2,2);
    }
    ctx.fillStyle='#eaf8ff38';ctx.fillRect(x-5,y-5,11,11);
    ctx.fillStyle='#edf9ff68';ctx.fillRect(x-3,y-3,7,7);
    ctx.fillStyle='#283540';ctx.fillRect(x-1,y-2,3,5);
    ctx.fillStyle='#eaf9ff';ctx.fillRect(x,y-1,1,3);
    ctx.fillStyle='#fffde9';ctx.fillRect(x-1,y-4,3,2);ctx.fillRect(x-4,y-2,2,1);ctx.fillRect(x+3,y-2,2,1);ctx.fillRect(x,y-6,1,2);
  }
  function drawChairDanceGuest(actor){
    if(actor.chairDance==='done')return;
    const dance=actor.chairDance==='dance',time=finite(actor.chairDanceAge),cycle=Math.floor(time*6.8)%8;
    const walk=!dance&&actor.moving,pace=walk?Math.floor(time*7)%4:0,step=dance?[0,1,2,1,0,-1,-2,-1][cycle]:[0,2,0,-2][pace];
    const p=actorPoint(actor),rock=dance?Math.sin(time*4.1):0,side=dance?(cycle<4?1:-1):(pixelDirection(Math.sin(finite(actor.facing)),Math.cos(finite(actor.facing))).endsWith('R')?1:-1);
    ellipse(ctx,p.x,p.y+1,5,1,'#16182360');
    ctx.save();ctx.translate(Math.round(p.x+rock*2),Math.round(p.y-(dance&&Math.abs(step)===2?1:0)));ctx.scale(side,1);
    const box=(c,x,y,w,h)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
    const shape=(c,ps)=>polygon(ctx,ps.map(([x,y])=>({x,y})),c);
    const ink='#211d2a',skin='#cc9679',shirt='#637e77';
    for(const k of [-1,1]){
      const x=k*4+k*step,y=(k*step>0?1:0);
      shape(ink,[[k*4-3,-19],[k*4+3,-18],[x+3,-3-y],[x+5,-1-y],[x+5,1-y],[x-4,1-y],[x-4,-4-y]]);
      shape(k===1?'#5c5b66':'#474650',[[k*4-2,-18],[k*4+2,-17],[x+2,-4-y],[x-2,-3-y]]);
      box('#aaaaa0',x-2,-1-y,5,1);
    }
    shape(ink,[[-9,-28],[-6,-32],[4,-32],[9,-27],[9,-20],[5,-16],[-6,-17],[-9,-21]]);
    shape(shirt,[[-7,-27],[-5,-30],[3,-30],[7,-26],[7,-21],[4,-18],[-5,-19],[-7,-22]]);
    box('#9cb1a0',-5,-29,3,7);box('#3d5357',4,-27,2,9);
    const chairRaise=dance?[0,-2,-5,-3,0,1,-1,1][cycle]:0;
    if(dance){
      const h=-24+chairRaise;
      shape(ink,[[4,h-11],[16,h-12],[16,h],[20,h+1],[20,h+14],[17,h+14],[17,h+5],[9,h+4],[9,h+13],[6,h+13],[6,h+2],[4,h]]);
      shape('#aab9c0',[[6,h-10],[14,h-11],[14,h-3],[6,h-2],[6,h-4],[12,h-5],[12,h-9],[6,h-8]]);
      shape('#727987',[[6,h-1],[14,h-2],[18,h],[18,h+3],[10,h+4],[6,h+2]]);
      box('#dae1e0',8,h,8,1);box('#aebdc3',8,h+4,1,8);box('#b9c5c9',18,h+4,1,9);
      shape(ink,[[-7,-28],[-10,-24],[-10,-18],[-6,-17],[-3,-21],[5,h+2],[4,h-2],[-3,-25],[-5,-28]]);
      shape(shirt,[[-8,-25],[-8,-20],[-6,-19],[-2,-23],[-3,-26]]);
      shape(ink,[[4,-29],[8,-28],[9,-24],[15,h+3],[15,h+6],[10,h+6],[3,-24]]);
      shape(skin,[[2,-23],[6,h-1],[8,h],[7,h+2],[3,h+2]]);
      box(skin,11,h+3,4,3);box('#ebbc9c',12,h+3,3,1);
    }else {
      const swing=walk?[0,2,0,-2][pace]:0;
      shape(ink,[[-8,-28],[-6,-27],[-4+swing,-19],[-5+swing,-16],[-8+swing,-17],[-10,-24]]);
      box(skin,-7+swing,-19,3,3);
      shape(ink,[[7,-28],[9,-26],[8-swing,-20],[10-swing,-17],[7-swing,-15],[4,-22]]);
      box(skin,7-swing,-18,3,3);
    }
    box(ink,-4,-34,9,5);box(skin,-3,-34,7,5);
    shape(ink,[[-7,-42],[-4,-46],[3,-46],[7,-43],[8,-38],[6,-34],[3,-32],[-3,-32],[-6,-35],[-7,-39]]);
    shape(skin,[[-5,-41],[4,-43],[6,-40],[6,-37],[7,-36],[5,-35],[5,-34],[2,-33],[-3,-33],[-5,-36]]);
    box('#ada3a1',-5,-42,2,6);box('#9b9291',-4,-35,2,2);
    box('#393446',-3,-40,10,1);box('#393446',0,-39,1,2);box('#393446',5,-39,1,2);
    box('#d6d5d1',1,-39,2,1);box('#d6d5d1',6,-39,1,1);box('#80584f',2,-35,3,1);
    shape(ink,[[-8,-43],[-7,-47],[-3,-49],[2,-49],[6,-47],[7,-44],[11,-44],[12,-42],[3,-41],[-6,-41]]);
    shape('#235290',[[-7,-44],[-6,-47],[-3,-48],[2,-48],[5,-46],[6,-44],[10,-44],[10,-43],[2,-42],[-6,-42]]);
    box('#4d86bd',-4,-47,6,1);box('#4d86bd',-3,-44,3,1);box('#c4d8df',2,-46,2,1);
    ctx.restore();
  }

  function drawFFIncidentGuest(actor){
    if(['return','done'].includes(actor.ffIncident))return;
    const looking=actor.ffIncident==='look',talking=actor.ffIncident==='bother';
    const time=finite(actor.ffIncidentAge),walk=actor.moving,phase=Math.floor(time*7)%4;
    const step=walk?[0,2,0,-2][phase]:0,gesture=talking?[0,2,1,3][phase]:0;
    const side=looking?(Math.floor(time*3)%2?1:-1):pixelDirection(Math.sin(finite(actor.facing)),Math.cos(finite(actor.facing))).endsWith('R')?1:-1;
    const p=actorPoint(actor),bob=walk&&phase%2?1:0;
    ellipse(ctx,p.x,p.y+1,5,1,'#16182360');
    ctx.save();ctx.translate(Math.round(p.x),Math.round(p.y-bob));ctx.scale(side,1);
    const box=(c,x,y,w,h)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
    const shape=(c,ps)=>polygon(ctx,ps.map(([x,y])=>({x,y})),c);
    const ink='#211929',skin='#ca9578',lite='#ebbaa0',shirt='#563646';
    for(const k of [-1,1]){
      const x=k*4+k*step,y=Math.max(0,k*step-1);
      shape(ink,[[k*4-3,-19],[k*4+3,-17],[x+3,-3-y],[x+5,-1-y],[x+5,1-y],[x-4,1-y],[x-4,-4-y]]);
      shape(k===1?'#55515d':'#3a3747',[[k*4-2,-17],[k*4+2,-17],[x+2,-4-y],[x-2,-3-y]]);
      box('#a09588',x-2,-1-y,5,1);
    }
    shape(ink,[[-10,-29],[-5,-33],[4,-33],[9,-29],[10,-23],[8,-18],[4,-16],[-6,-17],[-9,-20]]);
    shape(shirt,[[-8,-27],[-4,-31],[4,-31],[8,-28],[8,-23],[6,-19],[3,-18],[-6,-19],[-8,-22]]);
    shape('#704653',[[-6,-28],[-4,-30],[-2,-29],[-1,-20],[-6,-20]]);
    box('#886351',-2,-34,5,4);
    shape(ink,[[-7,-40],[-5,-46],[-1,-49],[4,-48],[7,-45],[8,-40],[6,-37],[6,-34],[2,-32],[-3,-32],[-6,-35]]);
    shape(skin,[[-5,-41],[-4,-45],[-1,-47],[3,-46],[6,-43],[6,-39],[7,-37],[5,-36],[4,-34],[1,-33],[-3,-34],[-5,-36]]);
    shape(lite,[[-2,-45],[0,-46],[4,-45],[6,-42],[5,-40],[2,-40],[-1,-42]]);
    box('#a4a0a3',-6,-40,2,5);box('#a4a0a3',-4,-35,2,2);
    box('#655052',1,-41,4,1);box('#604754',4,-40,1,1);box('#87575b',3,-36,3,1);
    box('#c67d65',3,-38,1,1);box('#c38a72',0,-37,2,1);box('#c29f8b',2,-34,2,1);
    box('#b88a3d',-4,-32,1,3);box('#e8bc63',-3,-30,1,3);box('#f6d47c',-2,-28,4,1);box('#c69e4d',2,-30,1,3);
    box('#f6d47c',3,-32,1,3);box('#f6d47c',0,-27,2,2);
    shape(ink,[[-7,-28],[-10,-25],[-9,-19],[-7,-16-step],[-4,-17-step],[-5,-22],[-4,-28]]);
    box(skin,-8,-19-step,3,3);
    const y=-25-gesture;
    shape(ink,[[6,-29],[9,-27],[9,-22],[15,y+5],[15,y+8],[11,y+8],[6,-21],[4,-25]]);
    shape(skin,[[8,-24],[12,y+5],[14,y+5],[14,y+7],[11,y+7],[7,-22]]);
    if(actor.ffIncident!=='exit'){
      box(ink,11,y-2,6,8);box('#b9bfc0',12,y-1,4,6);box('#b17437',12,y+1,4,3);
      box('#ebce85',12,y+1,4,1);box('#efe8d6',12,y-1,1,4);
    }
    ctx.restore();
  }

  function drawPetHallManager(actor,state,action){
    const sheet=assets.petHallManager,dirs={FR:0,BR:1,BL:2,FL:3};
    const row=dirs[pixelFacing(actor,'hired-1',action,state)]??0;
    const col=action==='clean'?5+Math.floor(seconds*6)%2:actor.moving?1+Math.floor(seconds*7)%4:0;
    ctx.drawImage(sheet,col*64,row*64,64,64,-27,-51,54,54);
  }
  function drawVipFallback(a,dx,dy,width,height,style){
    const row=Math.round(a.sh*.6875),split=Math.round(height*row/a.sh),fit=['Beach','Worker','Farmer','Punk'].includes(style)?1.14:1.075;
    const upper=Math.round(split*fit),w=Math.round(width*(1+(fit-1)*.5));
    ctx.drawImage(a.sheet,a.sx,a.sy+row,a.sw,a.sh-row,dx,dy+split,width,height-split);
    ctx.drawImage(a.sheet,a.sx,a.sy,a.sw,row,dx+Math.round((width-w)/2),dy+split-upper,w,upper);
  }
  function drawActor(a,state){
    if(state.owner===1&&a.ffIncident==='exit'){drawFFIncidentGuest(a);return;}
    if(state.owner===2&&a.chairDance){drawChairDanceGuest(a);return;}
    if(a.role==='inspector'){drawInspector(a);return;}
    let role=String(a.role||'guest').toLowerCase();if(role==='band')role=String(a.id||'singer');if(role==='seated'&&a.id?.startsWith('bar-seat-'))role='barseated';
    if(a.drunkIncident==='fight'||a.drunkIncident==='exit')role='guest';
    const pose=pixelAudiencePose(a,state,seconds);
    const frozen=frozenPerformer(a,state);
    let action=pose.action;if(pose.kind==='cheer'&&action==='highfive'&&!assets.spriteMeta.roles?.[role]?.actions?.highfive)action='idle';if(action==='sweep')action='clean';else if(a.moving&&!frozen&&!pose.formation&&!['mosh','slam','surf','support'].includes(action))action='walk';
    const bar=assets.venueMeta?.barRegion;
    if(role==='bartender'&&!a.moving&&bar&&a.x<bar.xMax&&a.z>=bar.zMin&&a.z<=bar.zMax&&['idle','serve'].includes(action))action='idle';
    const active=['playing','closing'].includes(state.phase)&&!frozen;
    const band=role==='singer'||role==='guitarist'||role==='bassist'||role==='drummer';
    const performance=bandPerformanceProfile(state),bandTime=performance.legacy?seconds:seconds*performance.speed+hash(a.id)%17*.23;
    const jump=assets.spriteMeta.roles?.[role]?.actions?.jump?pixelBandJump(role,action,bandTime,active,performance.legacy?1:performance.jumpIntensity):null;
    if(jump)action='jump';
    const frame=active?Math.floor(seconds*(action==='walk'?7:action==='clean'?6:band?8:5)+hash(a.id)%4):0;
    const p=actorPoint(a,finite(a.y)),ground=actorPoint(a,role==='surfer'||a.festivalLead?0:finite(a.y)),surf=(action==='surf'||role==='surfer')&&finite(a.y)>.1;
    const liftedSurfer=a.festivalLead&&a.festivalLiftReady&&finite(a.y)>.05;
    if(!seatFor(a)?.hideShadow&&(role!=='drummer'||action!=='perform'))ellipse(ctx,ground.x,ground.y+1,liftedSurfer?12:Math.round(4*(jump?.shadow||1)),liftedSurfer?2:1,liftedSurfer||jump?'#16182348':'#16182360');
    const vipSeat=state.owner===2&&role==='seated'&&!!PET_VIP_SEATS[a.seatId]&&!!seatFor(a);
    const appearance=audienceIdentity(a,state.owner),art=assets.patronArt?.get(appearance);
    const full=art?authoredFrame(a,pose,action,pixelFacing(a,role,action,state),active,art.sheet):null;
    const atlas=full?null:festivalAtlasFrame(a,state)||atlasFrame(a,a.festivalLead&&action==='surf'?'surfer':role,action,frame,state,frozen?0:jump?.frame??(action==='highfive'?pose.frameOverride:pose.festivalAction==='skank'?1:null),band&&action==='perform'?bandTime:pose.animationSeconds),meta=atlas?.meta||{},entry=atlas?.entry||{},size=entry.drawHeight||meta.drawHeight||40;
    const varied=!!pose.kind,bob=!band&&active?(varied?pose.bob:['dance','mosh','slam'].includes(action)?Math.round(Math.sin(seconds*5+hash(a.id)%17)*.6):0):0;
    ctx.save();ctx.translate(Math.round(p.x+(active?pose.sway:0)),Math.round(p.y+bob-(jump?.lift||0)-(active?pose.lift||0:0)));if(active&&pose.lean)ctx.rotate(pose.lean);
    if(surf&&!entry.horizontal&&!full?.horizontal){ctx.rotate(-Math.PI/2);ctx.translate(0,-7);}
    if(state.owner===2&&a.id==='hired-1'&&ready(assets.petHallManager)){
      drawPetHallManager(a,state,action);
    }else if(full){
      if(!(vipSeat?drawVipSeatedPatron(ctx,art,full,appearance):drawWholePatron(ctx,art,full)))throw new Error('Missing verified patron frame');
      if(active&&pose.phoneLight&&full.clip!=='flash')drawPhoneLight(a,role,action,pose,size,state);
    }else if(atlas){const scale=size/atlas.sh,dw=entry.drawWidth||meta.drawWidth||atlas.sw*scale,dh=size,footX=entry.footX??meta.footX??atlas.sw/2,footY=entry.footY??meta.footY??atlas.sh,dx=Math.round(-footX*dw/atlas.sw),dy=Math.round(-footY*dh/atlas.sh);if(atlas.flip)ctx.scale(-1,1);if(active&&pose.festivalAction==='skank')drawSkankFrame(atlas,dx,dy,Math.round(dw),Math.round(dh),pose);else if(vipSeat)drawVipFallback(atlas,dx,dy,Math.round(dw),Math.round(dh),a.styleKey);else ctx.drawImage(atlas.sheet,atlas.sx,atlas.sy,atlas.sw,atlas.sh,dx,dy,Math.round(dw),Math.round(dh));if(active&&pose.phoneLight)drawPhoneLight(a,role,action,pose,size,state);}
    else throw new Error('No pixel character atlas entry for '+role);
    const bell=state.goldenBell;
    const bellPhase=bell?.actorIds?.has(a.id)?bell.age-3.04-(hash(a.id)%27)*.016:-1;
    const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
    const bellLift=bellPhase<0?0:ease(bellPhase/.72)*(1-ease((bellPhase-4.26)/.55));
    if(bellLift>0){
      const lift=bellLift,side=(hash(a.id)%2)*2-1;
      const shoulderY=role==='seated'?-17:-27;
      const handX=Math.round(side*(11+3*lift)),handY=Math.round(shoulderY+5-24*lift);
      ctx.save();
      ctx.lineCap='round';ctx.lineJoin='round';
      ctx.beginPath();ctx.moveTo(side*5,shoulderY);
      ctx.lineTo(side*11,shoulderY+4-9*lift);ctx.lineTo(handX,handY);
      ctx.strokeStyle='#221924';ctx.lineWidth=5;ctx.stroke();
      ctx.strokeStyle='#d29d76';ctx.lineWidth=2.5;ctx.stroke();
      const x=handX-4,y=handY-10;
      const box=(color,dx,dy,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x+dx,y+dy,w,h);};
      box('#35212a',0,0,8,11);box('#35212a',7,3,4,6);
      box('#fff0ba',1,1,6,2);box('#fee09c',1,3,6,7);
      box('#f9b33d',2,4,5,5);box('#f88e2c',4,5,2,4);
      box('#fff2c2',8,4,2,4);box('#fff6d0',2,4,1,4);
      ctx.restore();
    }
    ctx.restore();
    if(active&&pose.reach){
      const target=actorPoint(pose.reach);
      const arms=pixelTrainArmAnchors({x:p.x,y:p.y+bob},target,full?52:size);
      for(const {start,elbow,hand}of arms){
        ctx.save();ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();
        ctx.moveTo(Math.round(start.x),Math.round(start.y));ctx.lineTo(Math.round(elbow.x),Math.round(elbow.y));ctx.lineTo(Math.round(hand.x),Math.round(hand.y));
        ctx.lineWidth=3;ctx.strokeStyle='#171825';ctx.stroke();ctx.lineWidth=1.5;ctx.strokeStyle='#9c8679';ctx.stroke();
        ctx.fillStyle='#d8ad8c';ctx.fillRect(Math.round(hand.x)-1,Math.round(hand.y)-1,2,2);ctx.restore();
      }
    }
    if(active&&pose.cheer){ctx.fillStyle='#ffe9ac';ctx.fillRect(Math.round(p.x-9),Math.round(p.y-size+6),1,3);ctx.fillRect(Math.round(p.x+8),Math.round(p.y-size+2),1,3);}
    if(active&&pose.kind==='fight'&&pose.strike){
      const side=pixelFacing(a,role,action,state).endsWith('R')?1:-1,x=Math.round(p.x+side*11),y=Math.round(p.y-size*.51);
      ctx.fillStyle='#edb778';ctx.fillRect(x,y,2,1);ctx.fillRect(x+side*3,y-3,1,2);
      ctx.fillStyle='#f4dfbd';ctx.fillRect(x+side*3,y+2,1,2);
    }
    if(action==='clean'){const swing=Math.sin(seconds*7+hash(a.id)%5)*2;polygon(ctx,[{x:p.x+4,y:p.y-16},{x:p.x+5,y:p.y-16},{x:p.x+10+swing,y:p.y+2},{x:p.x+9+swing,y:p.y+2}],'#b69061');ctx.fillStyle='#c7b27e';ctx.fillRect(Math.round(p.x+6+swing),Math.round(p.y+2),7,2);ctx.fillStyle='#857150';for(let i=0;i<3;i++)ctx.fillRect(Math.round(p.x+6+swing+i*2),Math.round(p.y+4),1,2);}
    if(state.owner===1&&a.ffIntervening){
      ctx.fillStyle=a.ffIntervening?'#a8d9dd':'#f5ce8c';ctx.fillRect(p.x,p.y-51,2,4);ctx.fillRect(p.x,p.y-45,2,2);
    }
    if((a.id==='assisted-guest'||role==='assisted')&&state.floor?.guestActive){ctx.fillStyle='#f4c86e';ctx.fillRect(Math.round(p.x),Math.round(p.y-48),2,5);ctx.fillRect(Math.round(p.x),Math.round(p.y-41),2,2);}
  }
  function inspectorFrame(actor){
    const meta=assets.inspectionModels||{},direction=pixelDirection(Math.sin(finite(actor.facing)),Math.cos(finite(actor.facing)));
    const row=meta.models?.find(m=>m.id===actor.id)?.row??clamp(actor.index,0,2),frames=meta.walkFrames||[1,2];
    return{direction,row,column:(meta.directionColumns?.[direction]||0)+(actor.moving?frames[Math.floor(seconds*(meta.walkFps||6))%frames.length]:meta.idleFrame||0),...actorPoint(actor)};
  }
  function drawInspector(actor){
    const sheet=assets.inspectors,meta=assets.inspectionModels||{};if(!ready(sheet))throw new Error('Missing inspection team artwork.');
    const p=inspectorFrame(actor),fw=meta.frameWidth||64,fh=meta.frameHeight||64,dw=meta.drawWidth||54,dh=meta.drawHeight||54;
    ellipse(ctx,p.x,p.y+1,4,1,'#16182360');
    ctx.drawImage(sheet,p.column*fw,p.row*fh,fw,fh,Math.round(p.x-(meta.footX??32)*dw/fw),Math.round(p.y-(meta.footY??60)*dh/fh),dw,dh);
  }
  function drawMenuCategoryIcon(item,x,y){
    const rect=(color,dx,dy,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x+dx,y+dy,w,h);};
    if(item.isFood){
      rect('#293548',3,16,18,3);rect('#293548',6,19,12,2);
      rect('#293548',6,11,12,5);rect('#293548',9,7,6,4);rect('#293548',11,5,2,2);
      rect('#e7a55c',8,12,8,3);rect('#ffe5a6',10,8,4,4);
    }else if(['draft','bottle','zeroBeer'].includes(item.group)){
      rect('#293548',5,5,12,15);rect('#293548',17,9,4,8);rect('#fff5d8',17,11,2,4);
      rect('#d28c39',7,9,8,9);rect('#ffe5a6',7,6,8,4);
    }else{
      rect('#293548',4,5,16,3);rect('#293548',6,8,12,3);rect('#293548',8,11,8,3);
      rect('#293548',11,14,2,6);rect('#293548',8,20,8,2);
      rect('#b75070',8,8,8,2);rect('#b75070',10,10,4,2);
    }
  }
  function orderBubbles(state){
    const definition=assets.spriteMeta?.atlases?.orders,columns=definition?.columns||6;
    const orders=pixelOrderBubblePlacements(state,a=>actorPoint(a,finite(a.y)),assets.spriteMeta);if(!orders.length)return;
    const sheet=assets.atlases?.orders;
    const fw=definition?.frameWidth||32,fh=definition?.frameHeight||32;
    const menu=menuForOwner(state.owner);
    // Keep the first order readable when head-anchored cards overlap.
    for(const b of orders.slice().reverse()){
      if(b.x+offsetX+b.width<0||b.x+offsetX>width||b.y+b.height+b.tail<0||b.y>height)continue;
      const x=b.x,y=b.y,w=b.width,h=b.height,cx=b.neckX;
      ctx.fillStyle='#182333';ctx.fillRect(x+2,y,w-4,h);ctx.fillRect(x,y+2,w,h-4);
      polygon(ctx,[{x:cx-4,y:y+h-1},{x:cx+4,y:y+h-1},{x:b.tipX,y:b.tipY}],'#182333');
      ctx.fillStyle='#fff5d8';ctx.fillRect(x+2,y+1,w-4,h-2);ctx.fillRect(x+1,y+2,w-2,h-4);
      polygon(ctx,[{x:cx-2,y:y+h-1},{x:cx+2,y:y+h-1},{x:b.tipX,y:b.tipY-2}],'#fff5d8');
      const icon=venueOrderIconRects(state.owner,menu[b.item]);
      if(icon){
        ctx.save();ctx.translate(x+4,y+2);ctx.scale(1.5,1.5);
        for(const [color,dx,dy,w,h] of icon){ctx.fillStyle=color;ctx.fillRect(dx,dy,w,h);}
        ctx.restore();
      }else if(b.item<columns&&ready(sheet))ctx.drawImage(sheet,b.item*fw,0,fw,fh,x+4,y+2,24,24);
      else drawMenuCategoryIcon(menu[b.item],x+4,y+2);

    }
  }
  function paper(state,dt){
    const f=state.floor||{},session=state.journey?.session||0;
    if(night!==session||observedFloor!==state.floor){night=session;observedFloor=state.floor;seenEffects.clear();particles.length=0;}
    for(const event of state.effects||[]){const id=[event.serial,event.kind,event.time].join(':');if(seenEffects.has(id))continue;seenEffects.add(id);if(finite(state.elapsed)-finite(event.time)>1.2)continue;particles.push(...pixelPaperBurst(event));if(particles.length>160)particles.splice(0,particles.length-160);}
    for(const mark of pixelGroundPaper(f)){
      const p=project(mark.x,mark.z,.03),x=Math.round(p.x),y=Math.round(p.y);
      ctx.fillStyle='#10172399';ctx.fillRect(x-1,y+2,mark.kind?11:6,1);ctx.fillStyle=mark.color;
      if(mark.kind){ctx.fillRect(x,y,4,2);ctx.fillRect(x+3,y+1,4,2);ctx.fillRect(x+6,y,3,2);ctx.fillStyle='#fff7e8';ctx.fillRect(x+1,y,3,1);}
      else ctx.fillRect(x,y,mark.index%3===1?2:4,mark.index%3===1?4:2);
    }
    return()=>{for(let i=particles.length-1;i>=0;i--){
      const a=particles[i];a.age+=dt;a.vy-=dt*(a.kind?.8:1.3);a.x+=a.vx*dt;a.z+=a.vz*dt;a.y+=a.vy*dt;
      if(a.y<.03||a.age>8||a.x>10.3||a.z<-7){particles.splice(i,1);continue;}
      const p=project(a.x,a.z,a.y),x=Math.round(p.x+Math.sin(a.phase+a.age*6)*1.5),y=Math.round(p.y);
      if(a.kind){
        for(let segment=0;segment<5+a.index%4;segment++){
          const sx=Math.round(x+Math.sin(a.phase+a.age*5+segment*.85)*2.5);
          ctx.fillStyle=segment%3===2?'#d6cee0':a.color;ctx.fillRect(sx,y+segment*2,3,2);
        }
      }else{
        const turn=Math.floor(a.age*8+a.phase)%3;ctx.fillStyle=a.color;ctx.fillRect(x,y,turn===1?2:turn===2?4:3,turn===1?4:turn===2?2:3);
      }
    }};
  }
  function stageLights(state){
    if(!pixelStageLightingActive(state))return;
    // Authored venue / artist lighting style. These speeds do not imply track
    // BPM. The shared presentation clock freezes all light movement on pause.
    const profile=pixelStageLightingProfile(state),lightTime=seconds*profile.speed;
    const rig=[
      {source:[2.55,5.8,4.6],target:[1.8,-1.2,.12],color:'#48d8ff'},
      {source:[3.85,5.8,4.74],target:[6.5,3,.65],color:'#ff50c9'},
      {source:[7.25,5.8,5],target:[3.9,-1.8,.12],color:'#60dfff'},
      {source:[8.6,5.8,5.1],target:[8.2,2.8,.65],color:'#ffc16b'}
    ];
    const smooth=n=>{n=clamp(n,0,1);return n*n*(3-2*n);};
    const ring=(x,z,y,radius)=>Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;return project(x+Math.cos(a)*radius,z+Math.sin(a)*radius*.8,y);});
    ctx.save();ctx.globalCompositeOperation='screen';
    for(let i=0;i<rig.length;i++){
      const light={...rig[i],color:profile.colors[i]},phase=(lightTime+.12+(i%2)*.5)%1;
      const pulse=smooth(phase/.08)*(1-smooth((phase-.30)/.18));
      const sway=(Math.sin(lightTime*.72+i*1.7)*.48+Math.sin(lightTime*Math.PI*4+i*Math.PI)*.08)*Math.min(1.15,profile.energy);
      const [tx,tz,ty]=light.target,x=tx+sway,z=tz+Math.cos(lightTime*.58+i*1.4)*.24;
      const calibrated=assets.venueMeta?.lightSources?.[i],source=calibrated?{x:calibrated[0],y:calibrated[1]}:project(...light.source),end=project(x,z,ty),radius=i%2?1.18:1.48;
      const edge=project(x+radius,z,ty),poolRadius=Math.hypot(edge.x-end.x,edge.y-end.y);
      const pool=ctx.createRadialGradient(end.x,end.y,0,end.x,end.y,poolRadius);
      pool.addColorStop(0,light.color+'cc');pool.addColorStop(.42,light.color+'91');pool.addColorStop(1,light.color+'00');
      ctx.globalAlpha=(.32+pulse*.12)*profile.intensity;
      polygon(ctx,ring(x,z,ty+.006,radius*1.25),pool);
      const haze=ctx.createLinearGradient(source.x,source.y,end.x,end.y);
      haze.addColorStop(0,light.color+'d9');haze.addColorStop(.3,light.color+'a8');haze.addColorStop(1,light.color+'62');
      ctx.globalAlpha=(.17+.10*pulse)*profile.intensity;
      polygon(ctx,hull([source,...ring(x,z,ty,radius*.8)]),haze);
      // Small pixel-stepped source flares stay attached to the visible lamps.
      ctx.globalAlpha=(.08+pulse*.08)*profile.intensity;ellipse(ctx,source.x,source.y,12,8,light.color);
      ctx.globalAlpha=(.2+pulse*.15)*profile.intensity;ellipse(ctx,source.x,source.y,6,4,light.color);
      ctx.globalAlpha=Math.min(1,(.7+pulse*.2)*profile.intensity);ellipse(ctx,source.x,source.y,2,2,'#fff6df');
      ctx.globalAlpha=(.22+pulse*.1)*profile.intensity;ctx.fillStyle=light.color;
      ctx.fillRect(Math.round(source.x-9),Math.round(source.y),19,1);
      ctx.fillRect(Math.round(source.x),Math.round(source.y-7),1,15);
    }
    ctx.restore();
  }
  function albumCover(target,state){
    if(state.showcaseBandId)return;
    const image=assets.albumCovers?.[state.playlist];if(!ready(image))return;
    const quad=assets.venueMeta?.ledQuad||PIXEL_LED_QUAD;
    const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height,fit=pixelLedCoverFit(iw,ih,quad);if(!fit)return;
    target.save();target.beginPath();quad.forEach(([x,y],i)=>i?target.lineTo(x,y):target.moveTo(x,y));target.closePath();target.clip();
    target.transform(...fit.transform);target.fillStyle='#080b13';target.fillRect(0,0,fit.planeWidth,fit.planeHeight);
    target.imageSmoothingEnabled=true;
    target.drawImage(image,0,0,iw,ih,fit.x,fit.y,fit.width,fit.height);target.restore();
    // The screen sits behind the hanging lamp housings. Restore only those
    // original foreground silhouettes, rather than painting over the fixtures.
    target.save();target.beginPath();
    const fixtureScale=assets.venueMeta?.ledFixtureScale>0?assets.venueMeta.ledFixtureScale:1;
    for(const [x,y]of assets.venueMeta?.ledLamps||PIXEL_LED_LAMPS){
      const shape=[[-5,-12],[4,-11],[10,-4],[10,4],[4,10],[-5,9],[-11,3],[-10,-5]];
      shape.forEach(([dx,dy],i)=>i?target.lineTo(x+dx*fixtureScale,y+dy*fixtureScale):target.moveTo(x+dx*fixtureScale,y+dy*fixtureScale));target.closePath();
    }
    target.clip();target.drawImage(assets.venue,0,0,REF_W,REF_H);target.restore();
  }
  function dimStageDeck(target){
    polygon(target,(assets.venueMeta?.stageDeck||PIXEL_STAGE_DECK).map(([x,y])=>({x,y})),'rgba(5,9,18,0.72)');
  }
  function endedStage(target,state){
    if(!pixelStageLightingEnded(state))return;
    dimStageDeck(target);
    // Suppress the glow and bright glass baked into the authored lamp pixels.
    // Their housings remain visible; the separate LED and cyan rim stay lit.
    for(const [x,y]of assets.venueMeta?.stageLamps||PIXEL_STAGE_LAMPS){
      ellipse(target,x,y,12,11,'rgba(7,11,19,0.45)');
      ellipse(target,x,y,10,9,'rgba(7,11,19,0.70)');
      ellipse(target,x,y,7,6,'#17202c');ellipse(target,x,y,4,3,'#0b111a');
      target.fillStyle='#3c4652';target.fillRect(x-2,y-2,2,1);
    }
  }
  function drawLayer(layer,state){
    ctx.drawImage(layer.image,layer.x,layer.y);
    if(!layer.stage||!pixelStageLightingEnded(state))return;
    ctx.save();ctx.beginPath();layer.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.clip();dimStageDeck(ctx);ctx.restore();
  }
  function drawWallWaves(state){
    if(!state.wallWaves?.length)return;
    ctx.save();
    for(const wave of state.wallWaves){
      const age=finite(state.elapsed)-wave.time;
      if(age<0||age>=.72)continue;
      const q=age/.72,center=project(wave.x,wave.z,.03);
      ctx.globalAlpha=(1-q)*.78;
      ctx.strokeStyle=wave.beat===1?'#ff72ce':'#64e9ff';
      ctx.lineWidth=3-1.5*q;
      ctx.beginPath();ctx.ellipse(center.x,center.y,9+90*q,4+29*q,0,0,Math.PI*2);ctx.stroke();
      ctx.globalAlpha=(1-q)*.25;
      ctx.lineWidth=1;
      ctx.beginPath();ctx.ellipse(center.x,center.y,14+101*q,6+34*q,0,0,Math.PI*2);ctx.stroke();
    }
    ctx.restore();
  }
  function render(timestamp,state=getState()){
    if(destroyed)return;state=state||{};const now=finite(timestamp,performance.now()),dt=last==null?0:clamp((now-last)/1000,0,.1);last=now;const running=['playing','closing'].includes(state.phase)&&!state.paused;if(running)seconds+=dt;
    ctx.setTransform(backingX,0,0,backingY,0,0);
    selectVenue(state);background(state);roomLayers();ctx.save();ctx.translate(Math.round(offsetX),offsetY);ctx.imageSmoothingEnabled=false;const decor=seasonal.get(ownerVenue(state.owner).key);drawSeasonalLayer(ctx,decor?.wall,now);endedStage(ctx,state);stageLights(state);drawWallWaves(state);const airborne=paper(state,running?dt:0);
    const drawables=occluders.filter(layer=>!layer.actors?.length).map(layer=>({depth:layer.depth,draw:()=>drawLayer(layer,state)}));
    for(const prop of propLayers)drawables.push({depth:prop.depth,draw:()=>drawProp(ctx,prop)});
    if(decor?.tree)drawables.push({depth:decor.tree.depth,draw:()=>drawSeasonalLayer(ctx,decor.tree,now)});
    for(const feature of pixelVenueFeatures(state)){
      if(feature.arrangement){
        for(const placement of feature.placements)drawables.push({depth:placement.depth,draw:()=>drawPetUpgrade(ctx,feature,placement)});
      }else drawables.push({depth:feature.depth,draw:()=>drawFeature(ctx,feature)});
    }
    const models=modelRoster(state);
    for(const actor of state.actors||[]){if(actor.visible===false||models.length&&actor.role==='band')continue;const seat=seatFor(actor);let depth=seat?.depth??actorPoint(actor).y+(actor.action==='surf'?2:0);if(actor.id==='drummer'&&actor.action==='perform'&&assets.venueMeta?.drumForegroundDepth>0)depth=Math.min(depth,assets.venueMeta.drumForegroundDepth-1);drawables.push({depth,draw:()=>{const rearClip=behindRearShelf(actor,state);if(rearClip){ctx.save();ctx.beginPath();ctx.rect(427,0,REF_W-427,REF_H);ctx.clip();}drawActor(actor,state);if(rearClip)ctx.restore();for(const layer of occluders)if(layer.actors?.includes(actor.id)&&((seat&&!layer.rearExit)||(state.phase==='closing'&&(layer.rearExit?actor._rearExitActive:actor._seatExitOrigin&&Math.hypot(actor.x-actor._seatExitOrigin.x,actor.z-actor._seatExitOrigin.z)<1))))drawLayer(layer,state);}});}
    for(const model of models){let depth=modelPoint(model).y;if(model.role==='drummer'&&model.actor.action==='perform'&&assets.venueMeta?.drumForegroundDepth>0)depth=Math.min(depth,assets.venueMeta.drumForegroundDepth-1);drawables.push({depth,draw:()=>drawBandModel(model,state)});}
    drawables.sort((a,b)=>a.depth-b.depth);for(const item of drawables)item.draw();airborne();orderBubbles(state);ctx.restore();
  }
  function worldToScreen(x,z,y=0){const p=project(x,z,y);return{x:(p.x+offsetX)*cssW/width,y:(p.y+offsetY)*cssH/height};}
  function venuePixelToScreenY(y){return (y+offsetY)*cssH/height;}
  function getVenueBounds(){const left=Math.max(0,(28+offsetX)*cssW/width),right=Math.min(cssW,(932+offsetX)*cssW/width),top=offsetY*cssH/height,bottom=(REF_H+offsetY)*cssH/height;return{left,top,right,bottom,width:right-left,height:bottom-top};}
  function renderOverview(target,state=getState()){
    selectVenue(state);roomLayers();
    const w=target.canvas.width,h=target.canvas.height,scale=Math.min((w-8)/REF_W,(h-8)/REF_H),left=(w-REF_W*scale)/2,top=(h-REF_H*scale)/2;
    target.imageSmoothingEnabled=false;target.fillStyle='#1e2632';target.fillRect(0,0,w,h);
    target.drawImage(assets.venue,Math.round(left),Math.round(top),Math.round(REF_W*scale),Math.round(REF_H*scale));
    target.save();target.translate(left,top);target.scale(scale,scale);const decor=seasonal.get(ownerVenue(state.owner).key);drawSeasonalLayer(target,decor?.wall);
    const overviewLayers=propLayers.map(prop=>({depth:prop.depth,draw:()=>drawProp(target,prop)}));
    if(decor?.tree)overviewLayers.push({depth:decor.tree.depth,draw:()=>drawSeasonalLayer(target,decor.tree)});
    overviewLayers.sort((a,b)=>a.depth-b.depth);for(const layer of overviewLayers)layer.draw();for(const feature of pixelVenueFeatures(state)){if(feature.arrangement){for(const placement of feature.placements)drawPetUpgrade(target,feature,placement);}else drawFeature(target,feature);}albumCover(target,state);endedStage(target,state);target.restore();
    const models=modelRoster(state);
    for(const actor of state.actors||[]){
      if(actor.visible===false||models.length&&actor.role==='band')continue;
      const p=actorPoint(actor,finite(actor.y)),employee=['bartender','server'].includes(actor.role)||actor.id?.startsWith('hired-'),size=employee?4:3;
      const x=Math.round(left+p.x*scale-size/2),y=Math.round(top+p.y*scale-size/2);
      target.fillStyle='#111721';target.fillRect(x-1,y-1,size+2,size+2);
      target.fillStyle=actor.role==='inspector'?'#daff54':actor.id==='assisted-guest'?'#ffd36f':employee?'#6ee59a':actor.role==='band'?'#65dbef':'#f5e4c8';
      target.fillRect(x,y,size,size);
    }
    for(const model of models){const p=modelPoint(model),x=Math.round(left+p.x*scale-1.5),y=Math.round(top+p.y*scale-1.5);target.fillStyle='#111721';target.fillRect(x-1,y-1,5,5);target.fillStyle='#65dbef';target.fillRect(x,y,3,3);}
  }

  const petUpgradeArt=new Map();
  function petPixelPoly(c,points,color){
    const top=Math.min(...points.map(p=>p[1])),bottom=Math.max(...points.map(p=>p[1]));
    c.fillStyle=color;
    for(let y=top;y<bottom;y++){
      const scan=y+.5,edges=[];
      for(let i=0;i<points.length;i++){
        const [ax,ay]=points[i],[bx,by]=points[(i+1)%points.length];
        if((ay<=scan&&scan<by)||(by<=scan&&scan<ay))edges.push(ax+(bx-ax)*(scan-ay)/(by-ay));
      }
      edges.sort((a,b)=>a-b);
      for(let i=0;i+1<edges.length;i+=2){
        const l=Math.round(edges[i]),r=Math.round(edges[i+1]);if(r>l)c.fillRect(l,y,r-l,1);
      }
    }
  }
  function paintPetVip(c,level){
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    const p=(pts,color)=>petPixelPoly(c,pts,color);
    const chair=(x,y,right)=>{
      c.save();c.translate(x,y);if(right){c.translate(28,0);c.scale(-1,1);}
      ellipse(c,13,35,12,3,'rgba(20,11,19,.28)');
      p([[3,21],[7,22],[6,36],[4,37]],'#371e28');
      p([[20,23],[23,23],[23,37],[21,38]],'#371e28');
      rect(5,27,1,8,'#926343');rect(21,30,1,6,'#926343');
      p([[1,9],[5,4],[12,2],[21,3],[27,8],[27,23],[20,27],[7,25],[3,22]],'#3b1422');
      p([[2,8],[5,4],[14,2],[21,4],[25,7],[24,16],[18,20],[8,18],[3,15]],'#83283b');
      p([[4,8],[8,5],[15,4],[22,7],[19,10],[12,8],[6,11]],'#b14c55');
      p([[5,17],[12,19],[21,16],[25,19],[21,24],[12,26],[5,22]],'#661f34');
      p([[7,19],[12,20],[21,18],[20,22],[13,24],[7,22]],'#9e3546');
      rect(2,12,1,9,'#a06b4a');rect(25,9,1,12,'#9a6743');
      if(level>=3){
        p([[3,9],[9,6],[16,6],[23,9],[22,10],[16,7],[9,7],[3,10]],'#e1a56c');
        p([[5,20],[12,23],[20,21],[20,22],[12,25],[5,21]],'#d99b64');
        rect(5,28,1,7,'#e5a964');rect(21,29,1,7,'#d39b60');
      }
      c.restore();
    };
    // The retained tabletop and lamp are already painted in the room.
    chair(4,9,false);
    chair(130,36,true);
    p([[76,22],[88,25],[83,28],[71,25]],'#603523');
    p([[76,21],[88,24],[83,27],[71,24]],'#b78a51');
    p([[77,22],[85,24],[82,26],[74,24]],'#f3c27b');
    rect(78,23,2,1,'#714332');rect(82,24,2,1,'#714332');
    if(level>=2){
      p([[108,31],[115,33],[111,36],[104,34]],'#80503a');
      rect(108,26,4,8,'#71544d');rect(109,26,2,7,'#f2c16a');rect(109,25,3,1,'#f7e0a8');
    }
    if(level>=3){
      p([[89,27],[100,30],[96,32],[85,29]],'#452632');
      p([[90,27],[99,29],[96,31],[87,29]],'#cda060');
      rect(91,28,3,1,'#562d39');rect(96,29,1,1,'#562d39');
    }
  }
  function paintPetSpeaker(c,level,accent){
    const p=(pts,color)=>petPixelPoly(c,pts,color);
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    function box(x,y,w,h){
      p([[x,y],[x+7,y-4],[x+w+7,y+2],[x+w,y+6],[x,y+1]],'#394653');
      p([[x,y],[x+w,y+6],[x+w,y+h+6],[x,y+h]],'#171d24');
      p([[x+w,y+6],[x+w+7,y+2],[x+w+7,y+h+2],[x+w,y+h+6]],'#111720');
      p([[x+2,y+3],[x+w-2,y+7],[x+w-2,y+h+4],[x+2,y+h-1]],'#26343c');
      p([[x+2,y+h-2],[x+w-2,y+h+3],[x+w-2,y+h+4],[x+2,y+h-1]],'#57aebf');
      p([[x+1,y+2],[x+w,y+6],[x+w,y+7],[x+1,y+3]],'#67869a');
    }
    ellipse(c,19,44,17,2,'rgba(10,9,19,.26)');
    box(3,27,25,12);box(7,7,19,22);
    ellipse(c,16,23,6,6,'#11171f');ellipse(c,16,23,5,5,'#667988');
    ellipse(c,16,23,4,4,'#222e38');ellipse(c,16,23,2,2,'#101820');
    ellipse(c,16,13,3,3,'#6c7688');ellipse(c,16,13,2,2,'#25323c');
    for(let y=32;y<40;y+=2){p([[6,y],[24,y+4],[24,y+5],[6,y+1]],'#394651');}
    p([[4,29],[5,30],[5,40],[4,39]],'#4696a9');
    p([[4,39],[26,44],[26,45],[4,40]],'#469cb1');
    rect(9,29,1,1,'#76ddea');
    if(level>=2){rect(21,11,2,1,'#43b4ca');rect(21,13,2,1,'#32859c');rect(9,10,1,1,'#8397a6');}
    if(level>=3){
      const led=accent==='magenta'?'#e66cc8':'#5de0eb',low=accent==='magenta'?'#b345a2':'#359daf';
      ellipse(c,20,44,16,2,accent==='magenta'?'rgba(242,70,195,.20)':'rgba(62,226,246,.20)');
      p([[4,39],[27,44],[27,45],[4,40]],led);
      p([[4,29],[5,29],[5,40],[4,39]],led);
      p([[27,34],[28,34],[28,44],[27,45]],led);
      p([[28,44],[34,40],[34,41],[28,45]],low);
      p([[7,6],[14,2],[32,7],[30,8],[14,3],[7,7]],'#daa47a');
      p([[7,7],[8,8],[8,29],[7,28]],low);
      rect(23,11,1,1,led);
      for(const [i,h] of [2,4,3,5,4,2].entries()){
        const x=8+i*2,y=38+Math.floor(i/2);
        rect(x,y-h,1,h,led);
      }
    }
  }
  function drawPetUpgrade(target,feature,where){
    const key=feature.arrangement+'-'+feature.level+(feature.level>=3?where.accent||'':'');
    let sprite=petUpgradeArt.get(key);
    if(!sprite){
      const sample=feature.placements[0];
      sprite=surface(sample.width,sample.height);
      const c=sprite.getContext('2d');
      if(feature.arrangement==='pet-vip-table')paintPetVip(c,feature.level);else paintPetSpeaker(c,feature.level,where.accent);
      petUpgradeArt.set(key,sprite);
    }
    target.drawImage(sprite,where.x,where.y);
  }

  function drawProp(target,prop){target.drawImage(prop.image,prop.x,prop.y,prop.width,prop.height);}
  function drawFeature(target,feature){
    const meta=assets.venueFeatureModels,sheet=assets.venueFeatures,item=meta?.items?.[feature.id];
    if(!item||!ready(sheet))return;
    const fw=meta.frameWidth||96,fh=meta.frameHeight||96,size=feature.size;
    const cell=item.variants?.[feature.venue]||item,style=pixelVenueFeatureStyle(feature);
    if(!style){target.drawImage(sheet,cell.column*fw,cell.row*fh,fw,fh,Math.round(feature.x-(meta.footX??48)*size/fw),Math.round(feature.y-(meta.footY??88)*size/fh),size,size);return;}
    target.save();target.translate(feature.x,feature.y);target.transform(1,style.shearY,0,1,0,0);
    if(feature.type==='event'||feature.index!==0)ellipse(target,0,-1,Math.round(size*.24),Math.max(1,Math.round(size*.035)),'rgba(9,8,13,0.22)');
    target.filter=style.filter;
    target.drawImage(sheet,cell.column*fw,cell.row*fh,fw,fh,Math.round(-(meta.footX??48)*size/fw),Math.round(-(meta.footY??88)*size/fh),size,size);
    target.restore();
  }
  function destroy(){destroyed=true;observer.disconnect();particles.length=0;occluders=[];propLayers=[];city=null;}
  function getBandPresentation(state=getState()){
    selectVenue(state);
    return modelRoster(state).map(entry=>({id:entry.id,bandId:entry.bandId,role:entry.role,anchor:entry.member.anchor,row:entry.row,extra:entry.extra,file:entry.band.file,...bandFrame(entry,state),...modelPoint(entry)}));
  }
  function getAudiencePresentation(state=getState()){
    selectVenue(state);
    return(state.actors||[]).filter(actor=>actor.visible!==false&&['guest','seated','support','surfer'].includes(actor.role)).map(actor=>{
      const pose=pixelAudiencePose(actor,state,seconds),selected=assets.festivalModels?pixelFestivalFrame(actor,state,seconds,assets.festivalModels):null;
      return{id:actor.id,role:actor.role,seated:!!seatFor(actor),moving:!!actor.moving,action:pose.action,festivalAction:pose.festivalAction||null,
        atlas:selected?.atlas||null,row:selected?.row??null,column:selected?.column??null,style:selected?.style||null,lift:pose.lift||0,
        ...(pose.festivalAction==='skank'?{skankStep:pose.skankStep,skankKnee:pose.skankKnee,skankArm:pose.skankArm}:{}),
        ...(pose.festivalAction==='flash'?{phoneLight:!!pose.phoneLight,phoneWave:pose.phoneWave}:{}),...actorPoint(actor,finite(actor.y))};
    });
  }
  function getInspectorPresentation(state=getState()){selectVenue(state);return(state.actors||[]).filter(a=>a.role==='inspector'&&a.visible!==false).map(a=>({id:a.id,moving:!!a.moving,...inspectorFrame(a)}));}
  return{render,resize,destroy,worldToScreen,project,getVenueBounds,venuePixelToScreenY,renderOverview,getBandPresentation,getAudiencePresentation,getInspectorPresentation,getVenueFeaturePresentation:state=>pixelVenueFeatures(state||getState())};
}
