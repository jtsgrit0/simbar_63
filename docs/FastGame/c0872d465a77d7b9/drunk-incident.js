import {Audience} from './audience.js';
import {distance,walkable,pathfind,setCrowdRoute,move} from './navigation.js';
import {prepareCustomerExit,tickCustomerExit,SURFER_LOWER_SPEED} from './aftershow.js';

export const DRUNK_FIGHT_SECONDS=4;
const phases=new Set(['forming','fight','exit','done']);
const finite=(value,fallback=0,min=-20,max=20)=>Number.isFinite(+value)?Math.max(min,Math.min(max,+value)):fallback;
const customerId=id=>typeof id==='string'&&/^(?:patron-\d+|audience-\d+|arrival-\d+-\d+|freebird-wall-\d+|ff-table-\d+-guest-[01]|bar-seat-\d+|lounge-\d+|support-[0-2]|crowd-surfer)$/.test(id);
const find=(actors,id)=>actors.find(actor=>actor.id===id);
const clearPerformance=actor=>{for(const key of ['festivalAction','festivalSerial','festivalRemaining','festivalDuration','festivalLead','festivalSupport','festivalTarget','festivalLiftReady','festivalLiftElapsed','_festivalRouteRetry'])delete actor[key];actor._partner=null;actor._path=[];actor._pathAt=0;};

export function sanitizeDrunkIncident(value){
  if(!value||value.version!==1||!phases.has(value.phase)||!Array.isArray(value.participants))return null;
  const seen=new Set(),participants=[];
  for(const item of value.participants.slice(0,5)){
    if(!item||!customerId(item.id)||seen.has(item.id))continue;seen.add(item.id);
    participants.push({id:item.id,phase:item.phase==='gone'?'gone':'active',x:finite(item.x),z:finite(item.z),y:finite(item.y,0,0,3),ready:item.ready===true,
      standingReleased:item.standingReleased===true,egressPrepared:item.egressPrepared===true,egressAt:Math.trunc(finite(item.egressAt,0,0,3)),
      standGoal:item.standGoal&&Number.isFinite(item.standGoal.x)&&Number.isFinite(item.standGoal.z)?{x:finite(item.standGoal.x),z:finite(item.standGoal.z)}:null,
      egress:Array.isArray(item.egress)?item.egress.slice(0,3).filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z)).map(p=>({x:finite(p.x),z:finite(p.z)})):[]});
  }
  return{version:1,phase:participants.every(item=>item.phase==='gone')?'done':value.phase,elapsed:finite(value.elapsed,0,0,DRUNK_FIGHT_SECONDS),participants};
}
function pose(state,item,actor,index,actors){
  const gone=item.phase==='gone'||state.phase==='done';actor.drunkIncident=gone?'gone':state.phase==='exit'?'exit':state.phase==='fight'?'fight':'gather';
  actor.fightIndex=index;actor.fightElapsed=state.elapsed;actor.fightRemaining=Math.max(0,DRUNK_FIGHT_SECONDS-state.elapsed);
  actor.fightPartner=state.participants[(index+1)%state.participants.length]?.id||'';
  if(gone){actor.visible=false;actor.moving=false;return;}
  if(state.phase==='fight'){actor.action='fight';actor.moving=false;const partner=find(actors,actor.fightPartner);if(partner)actor.facing=Math.atan2(partner.x-actor.x,partner.z-actor.z);}
  else if(state.phase==='forming'&&item.ready){actor.action='listen';actor.moving=false;}
  else if(state.phase==='exit')actor.action='walk';
}
export function createDrunkIncident(actors,origin){
  const selected=origin?actors.filter(actor=>Audience.isAudience(actor)&&actor.visible!==false&&!actor.drunkIncident&&actor.id!==origin.id)
    .sort((a,b)=>distance(a,origin)-distance(b,origin)||a.id.localeCompare(b.id)).slice(0,5):[];
  const state={version:1,phase:selected.length?'forming':'done',elapsed:0,participants:selected.map(actor=>({id:actor.id,phase:'active',x:actor.x,z:actor.z,y:actor.y||0,ready:false,standingReleased:false,egressPrepared:false,egress:[],egressAt:0}))};
  for(const [index,item]of state.participants.entries()){
    const actor=find(actors,item.id);clearPerformance(actor);prepareCustomerExit(item,actor);
    item.ready=walkable(actor,false,false,actor.layout)&&(actor.y||0)<=.01&&(!actor.id.startsWith('support-')||(find(actors,'crowd-surfer')?.y||0)<=.01);
    if(item.ready){item.egress=[];item.egressAt=0;}pose(state,item,actor,index,actors);
  }
  if(state.participants.length&&state.participants.every(item=>item.ready)){state.phase='fight';for(const [index,item]of state.participants.entries())pose(state,item,find(actors,item.id),index,actors);}
  return state;
}
export function syncDrunkIncident(state,actors){
  if(!state)return;for(const item of state.participants){const actor=find(actors,item.id);if(actor){item.x=actor.x;item.z=actor.z;item.y=actor.y||0;}}
}
export function restoreDrunkIncident(state,actors){
  if(!state)return;
  for(const [index,item]of state.participants.entries()){
    const actor=find(actors,item.id);if(!actor){item.phase='gone';continue;}
    clearPerformance(actor);actor.x=item.x;actor.z=item.z;actor.y=item.y;
    if(item.standingReleased){actor.role='guest';actor.seat=false;actor.waitingSeat=false;actor.seatReleased=true;}
    actor.visible=item.phase!=='gone'&&state.phase!=='done';pose(state,item,actor,index,actors);
  }
}
function corridorDistance(point,item,actors){
  const actor=find(actors,item.id);if(!actor||item.ready||item.phase==='gone')return Infinity;
  let start=actor,best=Infinity;
  for(const goal of item.egress.slice(item.egressAt)){
    const dx=goal.x-start.x,dz=goal.z-start.z,size=dx*dx+dz*dz,t=size?Math.max(0,Math.min(1,((point.x-start.x)*dx+(point.z-start.z)*dz)/size)):0;
    best=Math.min(best,Math.hypot(point.x-start.x-t*dx,point.z-start.z-t*dz));start=goal;
  }
  return best;
}
function blocksEgress(point,item,actors,clearance=.48,from=null){
  if(corridorDistance(point,item,actors)<clearance)return true;
  const end=!item.ready&&item.phase!=='gone'&&item.egress.length>item.egressAt?item.egress.at(-1):null;
  // Keep the narrow turn after the chair exit clear too. A short yield may
  // clear it in several real steps rather than requiring one distant goal.
  const clearanceRadius=end?.z>2?1.6:1.05,radius=from?Math.min(clearanceRadius,distance(from,end||from)+.45):clearanceRadius;
  return!!end&&distance(point,end)<radius;
}
function yieldGoal(actor,item,state,actors){
  const candidates=[];
  for(const radius of [.65,.85,1])for(let turn=0;turn<16;turn++){
    const angle=turn*Math.PI/8,goal={x:actor.x+Math.cos(angle)*radius,z:actor.z+Math.sin(angle)*radius};
    if(!walkable(goal,false,false,actor.layout)||actors.some(other=>other!==actor&&other.visible!==false&&distance(goal,other)<.43))continue;
    if(state.participants.some(other=>other!==item&&(other.standGoal&&distance(goal,other.standGoal)<.5||blocksEgress(goal,other,actors,.5,actor))))continue;
    candidates.push(goal);
  }
  const people=actors.filter(other=>other!==actor&&other.visible!==false&&other.role!=='band'&&other.id!=='crowd-surfer').map(other=>({x:other.x,z:other.z}));
  return candidates.sort((a,b)=>distance(actor,a)-distance(actor,b)||a.z-b.z||a.x-b.x).find(goal=>pathfind(actor,goal,{people,layout:actor.layout}).length)||null;
}
function walkAside(actor,item,actors,dt){
  actor.action='walk';
  const nearby=actors.filter(other=>other===actor||other.visible!==false&&distance(actor,other)<1.6);
  actor._incidentRetry=Math.max(0,(actor._incidentRetry||0)-dt);
  if(!actor._incidentRetry&&(!actor._path?.length||actor._pathAt>=actor._path.length||distance({x:actor.targetX,z:actor.targetZ},item.standGoal)>.04||actor._blocked>.3)){setCrowdRoute(actor,item.standGoal,actors,false);actor._incidentRetry=.25;}
  const before={x:actor.x,z:actor.z};move(actor,dt,1.45,nearby);
  actor._incidentBlocked=distance(actor,before)>.001?0:(actor._incidentBlocked||0)+dt;
  if(actor._incidentBlocked>.8){item.ready=true;item.standGoal=null;actor._incidentRetry=0;actor._incidentBlocked=0;return;}
  if(distance(actor,item.standGoal)<=.05){item.ready=true;item.standGoal=null;actor._path=[];actor._pathAt=0;}
}
export function tickDrunkIncident(state,actors,dt){
  if(!state||state.phase==='done')return;
  if(state.phase==='forming'){
    const surfer=find(actors,'crowd-surfer'),stepped=new Set();
    for(const [index,item]of state.participants.entries()){
      const actor=find(actors,item.id);if(!actor||actor.visible===false){item.phase='gone';continue;}
      if((actor.y||0)>.01){actor.y=Math.max(0,actor.y-dt*SURFER_LOWER_SPEED);actor.action=actor.id==='crowd-surfer'?'surf':'listen';actor.moving=false;continue;}
      if(actor.id.startsWith('support-')&&(surfer?.y||0)>.01){actor.action='support';actor.moving=false;continue;}
      if(item.standGoal){walkAside(actor,item,actors,dt);stepped.add(item.id);continue;}
      if(!item.ready){
        if(!walkable(actor,false,false,actor.layout)){actor.action='walk';tickCustomerExit(item,actor,actors,dt,1.45);stepped.add(item.id);}
        if(walkable(actor,false,false,actor.layout)){item.ready=true;item.egress=[];item.egressAt=0;actor._path=[];actor._pathAt=0;}
      }
      pose(state,item,actor,index,actors);
    }
    // Authored chair exits can share a narrow lane. A person who has stood up
    // walks a short real route aside instead of blocking the next chair exit.
    for(const item of state.participants){
      const actor=find(actors,item.id);if(!actor||!item.ready||item.phase==='gone')continue;
      if(state.participants.some(other=>other!==item&&blocksEgress(actor,other,actors))){
        const goal=yieldGoal(actor,item,state,actors);if(goal){item.ready=false;item.standGoal=goal;actor._incidentRetry=0;if(!stepped.has(item.id))walkAside(actor,item,actors,dt);}
      }
    }
    if(state.participants.every(item=>item.phase==='gone'||item.ready)){state.phase='fight';state.elapsed=0;}
  }else if(state.phase==='fight'){
    state.elapsed=Math.min(DRUNK_FIGHT_SECONDS,state.elapsed+dt);
    if(state.elapsed>=DRUNK_FIGHT_SECONDS-1e-8){state.elapsed=DRUNK_FIGHT_SECONDS;state.phase='exit';}
  }
  for(const [index,item]of state.participants.entries()){
    const actor=find(actors,item.id);if(!actor||actor.visible===false){item.phase='gone';continue;}
    pose(state,item,actor,index,actors);
    if(state.phase==='exit'&&tickCustomerExit(item,actor,actors,dt)){
      item.phase='gone';actor.drunkIncident='gone';actor.visible=false;actor.moving=false;actor._path=[];actor._pathAt=0;
    }
  }
  if(state.participants.every(item=>item.phase==='gone'))state.phase='done';
  syncDrunkIncident(state,actors);
}

const chairDuration=7.5,chairExitLimit=30;
const chairCenter={x:4.7,z:-2.35};
const chairPhases=new Set(['dance','exit','done']);
const chairMix=value=>{
  let n=value>>>0;
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return (n^(n>>>16))>>>0;
};
export function chairDanceTime(owner,day,session,seed,lastDay=0){
  if(owner!==2||day<3||lastDay>0&&day-lastDay<4)return null;
  const roll=chairMix(seed^Math.imul(day,0x9e3779b1)^Math.imul(session,0x85ebca6b)^0x43484149);
  return roll%100<16?40+((roll>>>8)%62):null;
}
export function sanitizeChairDance(raw,session){
  if(!raw||raw.session!==session||!chairPhases.has(raw.phase)||!customerId(raw.id))return null;
  return {session,id:raw.id,phase:raw.phase,
    elapsed:finite(raw.elapsed,0,0,raw.phase==='dance'?chairDuration:chairExitLimit),
    x:finite(raw.x,chairCenter.x),z:finite(raw.z,chairCenter.z),y:0,
    egressPrepared:raw.egressPrepared===true,standingReleased:raw.standingReleased===true,
    egressAt:Math.trunc(finite(raw.egressAt,0,0,3)),
    egress:Array.isArray(raw.egress)?raw.egress.slice(0,3).filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z)).map(p=>({x:finite(p.x),z:finite(p.z)})):[]};
}
function poseChairDance(state,actor){
  if(!actor)return;
  actor.chairDance=state.phase;actor.chairDanceAge=state.elapsed;
  actor.drunkIncident=state.phase==='done'?'gone':'chair';
  if(state.phase==='done'){actor.visible=false;actor.moving=false;}
  else if(state.phase==='dance'){actor.action='dance';actor.moving=false;actor.y=0;}
  else actor.action='walk';
}
export function createChairDance(actors,orders,session){
  const busy=new Set(orders.map(o=>o.id));
  const chosen=actors.filter(a=>a.role==='guest'&&a.visible!==false&&customerId(a.id)&&!busy.has(a.id)&&!a.seat&&!a.seatId&&
    !a.drunkIncident&&!a.moving&&!a._partner&&!a.festivalAction&&!a.festivalLead&&!a.festivalSupport&&!a.festivalFormation&&
    !a.audienceArrival&&a.audienceZone!=='darts'&&distance(a,chairCenter)<2.8&&walkable(a,false,false,a.layout))
    .sort((a,b)=>distance(a,chairCenter)-distance(b,chairCenter)||a.id.localeCompare(b.id))[0];
  if(!chosen)return null;
  const state={session,id:chosen.id,phase:'dance',elapsed:0,x:chosen.x,z:chosen.z,y:0,egress:[],egressAt:0};
  clearPerformance(chosen);poseChairDance(state,chosen);return state;
}
export function restoreChairDance(state,actors){
  if(!state)return;
  const actor=find(actors,state.id);
  if(!actor){state.phase='done';return;}
  actor.x=state.x;actor.z=state.z;actor.y=0;
  clearPerformance(actor);poseChairDance(state,actor);
}
export function tickChairDance(state,actors,dt){
  if(!state||state.phase==='done')return '';
  const actor=find(actors,state.id);
  if(!actor){state.phase='done';return '';}
  if(state.phase==='dance'){
    state.elapsed=Math.min(chairDuration,state.elapsed+dt);
    if(state.elapsed>=chairDuration){
      state.phase='exit';state.elapsed=0;prepareCustomerExit(state,actor);
      poseChairDance(state,actor);return 'exit';
    }
  }else {
    state.elapsed=Math.min(chairExitLimit,state.elapsed+dt);
    if(tickCustomerExit(state,actor,actors,dt,2.15)||state.elapsed>=chairExitLimit){
      state.phase='done';actor._path=[];actor._pathAt=0;
    }
  }
  state.x=actor.x;state.z=actor.z;
  poseChairDance(state,actor);
  return '';
}


const ffPhases=new Set(['look','approach','bother','backoff','observe','intervene','exit','return','done']);
const ffBusy=(a,orders)=>!a||a.visible===false||a.role!=='guest'||a.seat||a.seatId||
  a.drunkIncident||a.ffIncident||a.moving||a._partner||a.audienceArrival||a.festivalAction||
  a.festivalLead||a.festivalSupport||a.festivalFormation||orders.some(o=>o.id===a.id);
export function ffIncidentTime(owner,day,session,seed,lastDay=0){
  if(owner!==1||lastDay>0&&day-lastDay<3)return null;
  if(lastDay===0)return 30;
  const roll=chairMix(seed^Math.imul(day,0xc2b2ae35)^Math.imul(session,0x27d4eb2d)^0x46464452);
  return roll%100<34?43+((roll>>>8)%59):null;
}
export function sanitizeFFIncident(raw,session){
  if(!raw||!ffPhases.has(raw.phase)||!Array.isArray(raw.targets))return null;
  const state=sanitizeChairDance({...raw,phase:raw.phase==='done'?'done':'exit'},session);
  const targets=[...new Set(raw.targets.filter(id=>customerId(id)&&id!==raw.id))].slice(0,2);
  if(!state||targets.length!==2)return null;
  return {...state,phase:raw.phase,targets,contact:finite(raw.contact,0,0,2),index:Math.trunc(finite(raw.index,0,0,1)),sceneTime:finite(raw.sceneTime,0,0,120),evidence:Math.trunc(finite(raw.evidence,0,0,3)),dispatched:raw.dispatched===true,credited:raw.credited===true};
}
function ffActorPose(state,a){
  a.ffIncident=state.phase;a.ffIncidentAge=state.elapsed;
  a.drunkIncident=['return','done'].includes(state.phase)?'gone':'ff';
  if(['return','done'].includes(state.phase)){a.visible=false;a.moving=false;}
}
export function createFFIncident(actors,orders,session){
  const candidates=actors.filter(a=>customerId(a.id)&&!ffBusy(a,orders)&&walkable(a,false,false,a.layout));
  const actorsInAisle=candidates.slice()
    .sort((a,b)=>Math.hypot(a.x-2,a.z+1)-Math.hypot(b.x-2,b.z+1)||a.id.localeCompare(b.id));
  for(const a of actorsInAisle){
    const near=candidates.filter(w=>w!==a&&distance(w,a)>.85&&distance(w,a)<4.6)
      .sort((x,y)=>distance(x,a)-distance(y,a)||x.id.localeCompare(y.id));
    if(near.length<2)continue;
    clearPerformance(a);a.action='listen';
    for(const p of near.slice(0,2))p.ffSafetyGuest=true;
    const state={session,id:a.id,phase:'look',elapsed:0,targets:[near[0].id,near[1].id],index:0,evidence:0,sceneTime:0,
      x:a.x,z:a.z,y:0,egress:[],egressAt:0};
    ffActorPose(state,a);return state;
  }
  return null;
}
export function restoreFFIncident(state,actors){
  if(!state)return;
  const a=find(actors,state.id);
  if(!a){state.phase='done';return;}
  a.x=state.x;a.z=state.z;a.y=0;
  clearPerformance(a);ffActorPose(state,a);
  if(!['done','return','exit'].includes(state.phase))for(const id of state.targets){const guest=find(actors,id);if(guest)guest.ffSafetyGuest=true;}
  if(['look','bother','observe','intervene'].includes(state.phase))a.action='listen';
}
function ffAdvance(state,phase,a){
  state.phase=phase;state.elapsed=0;state.contact=0;
  if(a){a._path=[];a._pathAt=0;a.moving=false;a._ffRetry=0;}
}
function ffFace(a,b){
  a.facing=Math.atan2(b.x-a.x,b.z-a.z);a.moving=false;a.action='listen';
}
function ffWalkNear(a,b,actors,dt,speed,radius){
  a._ffRetry=Math.max(0,(a._ffRetry||0)-dt);
  if(!a._ffRetry){
    const isStaff=a.role==='server',goals=[];
    for(let i=0;i<12;i++){
      const theta=i*Math.PI/6,goal={x:b.x+Math.cos(theta)*radius,z:b.z+Math.sin(theta)*radius};
      if(walkable(goal,isStaff,false,a.layout)&&actors.every(o=>o===a||o.visible===false||o.role==='band'||distance(o,goal)>.39))goals.push(goal);
    }
    goals.sort((x,y)=>distance(x,a)-distance(y,a));
    const people=actors.filter(o=>o!==a&&o.visible!==false&&o.role!=='band');
    const goal=goals.find(g=>pathfind(a,g,{staff:isStaff,people,layout:a.layout}).length)||goals[0];
    if(goal)setCrowdRoute(a,goal,actors,false);
    a._ffRetry=.55;
  }
  a.action='walk';move(a,dt,speed,actors);
}
export function dispatchFFIncident(state,actors){
  if(!state||state.evidence!==3||state.dispatched||!['bother','observe'].includes(state.phase))return false;
  const offender=find(actors,state.id);
  if(!offender||offender.visible===false)return false;
  state.dispatched=true;
  for(const id of state.targets){const a=find(actors,id);if(a)delete a.ffDiscomfort;}
  ffAdvance(state,'intervene',offender);
  return true;
}
export function tickFFIncident(state,actors,dt){
  if(!state||state.phase==='done')return '';
  const a=find(actors,state.id),worker=find(actors,'server');
  if(!a){for(const id of state.targets){const guest=find(actors,id);if(guest){delete guest.ffSafetyGuest;delete guest.ffDiscomfort;}}state.phase='done';return '';}
  const target=find(actors,state.targets[0]);
  let notice='';
  state.elapsed+=dt;state.sceneTime=(state.sceneTime||0)+dt;
  if(state.sceneTime>=39&&['look','approach','bother','backoff','observe'].includes(state.phase)){
    if(target)delete target.ffDiscomfort;ffAdvance(state,'intervene',a);
  }
  if(state.phase==='look'){
    a.action='listen';a.moving=false;
    if(state.elapsed>=2.5)ffAdvance(state,'approach',a);
  }else if(state.phase==='approach'){
    if(target?.visible!==false&&target&&distance(a,target)<=.94){
      ffAdvance(state,'bother',a);ffFace(a,target);notice='bother';
    }else if(!target||target.visible===false||state.elapsed>=6.5){
      ffAdvance(state,'observe',a);
    }else ffWalkNear(a,target,actors,dt,1.6,.78);
  }else if(state.phase==='bother'){
    if(target?.visible!==false&&target){ffFace(a,target);target.ffDiscomfort=true;}
    const seconds=state.index===0?4.2:8.5;
    if(state.elapsed>=seconds||!target||target.visible===false){
      if(target)delete target.ffDiscomfort;
      if(state.index===0){state.index=1;ffAdvance(state,'backoff',a);}
      else if(state.evidence===3)ffAdvance(state,'observe',a);
      else {state.index=0;ffAdvance(state,'backoff',a);}
    }
  }else if(state.phase==='backoff'){
    if(target&&target.visible!==false&&state.elapsed<1.8)ffWalkNear(a,target,actors,dt,1.65,1.65);
    else ffAdvance(state,target?.visible===false||!target?'observe':'approach',a);
  }else if(state.phase==='observe'){
    a.action='listen';a.moving=false;
  }else if(state.phase==='intervene'){
    if(worker&&distance(worker,a)>.96&&state.elapsed<5.8)ffWalkNear(worker,a,actors,dt,2.2,.72);
    else{
      if(worker){ffFace(worker,a);ffFace(a,worker);worker.ffIntervening=true;}
      state.contact=(state.contact||0)+dt;
      if(state.contact>=1.25){
        for(const id of state.targets){const guest=find(actors,id);if(guest){delete guest.ffSafetyGuest;delete guest.ffDiscomfort;}}
        ffAdvance(state,'exit',a);prepareCustomerExit(state,a);notice='exit';
      }
    }
  }else if(state.phase==='exit'){
    a.action='walk';
    if(worker){delete worker.ffIntervening;
      if(distance(worker,a)>1.25)ffWalkNear(worker,a,actors,dt,2.1,1.03);
      else ffFace(worker,a);
    }
    if(tickCustomerExit(state,a,actors,dt,2.05)||state.elapsed>=chairExitLimit){
      ffAdvance(state,worker?'return':'done',a);
      if(worker)worker._ffRetry=0;
    }
  }else if(state.phase==='return'){
    const home={x:worker?.homeX,z:worker?.homeZ};
    if(!worker||!Number.isFinite(home.x)||!Number.isFinite(home.z)||distance(worker,home)<.18||state.elapsed>=12){
      if(worker){worker.action='idle';worker.moving=false;worker._path=[];worker._pathAt=0;}
      ffAdvance(state,'done',a);
    }else {
      worker._ffRetry=Math.max(0,(worker._ffRetry||0)-dt);
      if(!worker._ffRetry){setCrowdRoute(worker,home,actors,false);worker._ffRetry=.65;}
      worker.action='walk';move(worker,dt,1.8,actors);
    }
  }
  state.x=a.x;state.z=a.z;ffActorPose(state,a);
  return notice;
}

