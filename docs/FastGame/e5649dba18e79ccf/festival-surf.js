import {distance, move, setCrowdRoute} from './navigation.js';

const plans = new WeakMap();
const NEAR = 3.25;
const planCache = new WeakMap();
const SIDE = .58;
const FRONT = .66;
const spacing = .36;
const closer = (dx,dz,r) => {
  const delta=dx*dx+dz*dz-r*r;
  return Math.abs(delta)<=1e-12?Math.hypot(dx,dz)<r:delta<0;
};
const cap = (value, min, max) => Math.max(min, Math.min(max, value));
const xy = ({x, z}) => ({x, z});
const mix = (a, b, t) => ({x:a.x + (b.x-a.x)*t, z:a.z + (b.z-a.z)*t});
const offset = (a, v, k) => ({x:a.x+v.x*k, z:a.z+v.z*k});
const member = a => a.role === 'guest' && !a.seat && !a.waitingSeat &&
  a.visible !== false && !a.drunkIncident && !a._partner && (a.y || 0) < .05;
const open = (game, p) => game._walkable(p, false, false);
const line = (game, a, b) => {
  const n = Math.ceil(distance(a,b)/.16);
  for(let i=0;i<=n;i++) if(!open(game,mix(a,b,n?i/n:0))) return false;
  return true;
};

function getPlans(game, eligible, serial, limit=2, availabilityOnly=false, leadId=null) {
  const floor = eligible.filter(a => member(a) && open(game,a));
  if(floor.length < 4) return [];
  const choices=[], early=[], bodies=game.actors.filter(o=>o.visible!==false&&o.role!=='band');
  for (let i=0;i<floor.length;i++) {
    const lead=floor[(i+serial)%floor.length];
    if(leadId&&lead.id!==leadId)continue;
    const near=floor.filter(a=>a!==lead&&distance(a,lead)<=NEAR)
      .sort((a,b)=>distance(a,lead)-distance(b,lead)).slice(0,5);
    if(near.length<3) continue;
    const origin=xy(lead);
    const neighbors=new Set(near);
    // All route points are within 1.45 + 1.28 + .66 of the origin.
    const vicinity=bodies.filter(o=>Math.abs(o.x-origin.x)<4&&Math.abs(o.z-origin.z)<4);
    const reachPenalty=near.slice(0,3).some(o=>distance(o,lead)>2.7)*.55;
    let best;
    for(let turn=0;turn<12;turn++){
      const angle=(turn+(serial%12))*Math.PI/6;
      const axis={x:Math.cos(angle),z:Math.sin(angle)};
      const lateral={x:-axis.z,z:axis.x};
      const left=offset(origin,lateral,-SIDE),right=offset(origin,lateral,SIDE);
      if(!open(game,left)||!open(game,right))continue;
      const leftCandidates=near.filter(a=>distance(a,left)<=2.8&&line(game,a,left));
      const rightCandidates=near.filter(a=>distance(a,right)<=2.8&&line(game,a,right));
      if(!leftCandidates.length||!rightCandidates.length)continue;
      for(const [firstDistance,lastDistance] of [[1.45,1.28],[1.15,1.05],[.93,.85],[.7,.65]]){
        const handoff=offset(origin,axis,firstDistance);
        const relay=offset(handoff,axis,FRONT);
        const leftMid=offset(handoff,lateral,-SIDE),rightMid=offset(handoff,lateral,SIDE);
        const first=[origin,left,right],second=[handoff,leftMid,rightMid];
        if(!open(game,relay)||!first.every((p,k)=>line(game,p,second[k])))continue;
        const relayCandidates=near.filter(a=>distance(a,relay)<=3.65&&line(game,a,relay));
        if(!relayCandidates.length)continue;
        for(const curve of [-.57,.57,0]){
          const exit={x:Math.cos(angle+curve),z:Math.sin(angle+curve)};
          const end=offset(handoff,exit,lastDistance),leftEnd=offset(end,lateral,-SIDE),relayEnd=offset(end,axis,FRONT);
          if(distance(rightMid,relayEnd)<.49||distance(rightMid,leftEnd)<.65)continue;
          // Routes are shared by every candidate team in this placement.
          const points=[left,right,leftMid,rightMid,relay,leftEnd,relayEnd,end];
          const blockers=vicinity.filter(o=>o!==lead&&points.some(p=>closer(o.x-p.x,o.z-p.z,spacing)));
          if(blockers.length>3||blockers.some(o=>!neighbors.has(o)))continue;
          if(!line(game,handoff,end)||!line(game,leftMid,leftEnd)||!line(game,relay,relayEnd))continue;
          let penalties;
          for(const a of leftCandidates){
            for(const b of rightCandidates){
              if(b===a)continue;
              for(const c of relayCandidates){
                if(c===a||c===b)continue;
                if(blockers.some(o=>o!==a&&o!==b&&o!==c))continue;
                if(availabilityOnly)return [true];
                if(!penalties){
                  const lanes=[[left,leftMid],[right,rightMid],[leftMid,leftEnd],[relay,relayEnd]];
                  penalties=[];
                  for(const o of vicinity)if(o!==lead){
                    let hits=0;
                    for(const [s,e] of lanes)if(nearSegment(s,e,o,.38))hits++;
                    if(hits)penalties.push([o,hits*1.8]);
                  }
                }
                let interference=0;
                for(const [o,penalty] of penalties)if(o!==a&&o!==b&&o!==c)interference+=penalty;
                const score=(distance(a,left)+distance(b,right))*.63+distance(c,relay)*.51
                  -(.30*(firstDistance+lastDistance))+(curve===0?.12:0)
                  +interference
                  +reachPenalty;
                if(!best||score<best.score)best={lead,a,b,c,origin,handoff,end,left,leftMid,leftEnd,right,rightMid,relay,relayEnd,score};
              }
            }
          }
        }
      }
    }
    if(best){
      // Prefer the first safe simultaneous pair; crowded approaches need
      // the existing exhaustive score ordering.
      if(limit===2&&cleanApproach(best,vicinity)){
        const second=early.find(other=>!conflict(best,other));
        if(second)return [second,best].sort((a,b)=>a.score-b.score);
        early.push(best);
      }
      choices.push(best);
      if(limit===1)return choices;
    }
  }
  choices.sort((a,b)=>a.score-b.score);
  const chosen=[];
  for(const team of choices){
    if(chosen.some(other=>conflict(team,other)))continue;
    chosen.push(team);
    if(chosen.length>=limit)break;
  }
  return chosen;
}

function cleanApproach(team,bodies){
  return [[team.a,team.left],[team.b,team.right]].every(([actor,p])=>
    distance(actor,p)<=1.85&&bodies.every(o=>o===actor||!nearSegment(actor,p,o,.39)));
}

function conflict(team,other){
  return [team.lead,team.a,team.b,team.c].some(actor=>[other.lead,other.a,other.b,other.c].includes(actor))||
    [team.origin,team.handoff,team.end].some(p=>[other.origin,other.handoff,other.end].some(q=>distance(p,q)<2.6));
}

function nearSegment(a,b,p,r){
  const dx=b.x-a.x,dz=b.z-a.z;
  const u=cap(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
  return closer(a.x+dx*u-p.x,a.z+dz*u-p.z,r);
}

function stateSerial(game){return Number(game.journey?.festival?.serial)||0;}

export function canCrowdSurf(game, eligible, fresh=false){
  const serial=stateSerial(game)+1;
  const members=eligible.filter(member),stamp=members.map(a=>a.id).join('|');
  const cached=planCache.get(game),now=Date.now();
  if(!fresh&&cached&&cached.serial===serial&&cached.stamp===stamp&&now-cached.at<400)return cached.ok;
  const ok=getPlans(game,members,serial,1,true).length>0;
  planCache.set(game,{serial,stamp,at:now,ok});
  return ok;
}

function claim(actor, team, serial, duration, lead=false){
  actor.festivalAction='surf';
  actor.festivalSerial=serial;
  actor.festivalRemaining=duration;
  actor.festivalDuration=duration;
  actor.festivalCarryTargetId=team.lead.id;
  if(lead){
    actor.festivalLead=true;
    actor.festivalLiftReady=false;
    actor.festivalLiftElapsed=0;
    actor.action='listen';
    actor.moving=false;
  }
}

export function planCrowdSurf(game, eligible, leadId=null){
  return getPlans(game,eligible,stateSerial(game)+1,leadId?1:2,false,leadId);
}

export function startCrowdSurf(game, selected){
  const serial=stateSerial(game);
  if(!selected.length)return false;
  const duration=game.journey.festival.duration;
  for(const team of selected){
    team.phase='prepare';team.elapsed=0;team.progress=0;
    claim(team.lead,team,serial,duration,true);
    for(const a of [team.a,team.b,team.c]) claim(a,team,serial,duration);
    team.a.festivalSupport=true;team.b.festivalSupport=true;
  }
  plans.set(game,selected);
  return true;
}

function walkTo(game,a,target,dt){
  a.festivalTarget=target;
  if(distance(a,target)<=.18){a.moving=false;return true;}
  a._festivalRouteRetry=Math.max(0,(a._festivalRouteRetry||0)-dt);
  const invalid=!a._path?.length||a._pathAt>=a._path.length||
    distance({x:a.targetX,z:a.targetZ},target)>.16;
  if(invalid&&!a._festivalRouteRetry){
    setCrowdRoute(a,target,game.actors,false);
    a._festivalRouteRetry=.25;
  }
  a.action='walk';
  return move(a,dt,2.15,game.actors)||distance(a,target)<=.22;
}

function face(a,b){a.facing=Math.atan2(b.x-a.x,b.z-a.z);}
function support(a,lead){a.action='support';a.festivalSupport=true;face(a,lead);}

function lift(team,y){
  team.lead.festivalLiftElapsed=cap(y/1.35,0,1)*1.2;
  team.lead.y=y;
  team.lead.action=y>.05?'surf':'listen';
  team.lead.festivalLiftReady=y>.05;
}

function carry(game,team,dt,leg){
  const updates=leg===1?[[team.lead,team.origin,team.handoff],[team.a,team.left,team.leftMid],[team.b,team.right,team.rightMid]]:
    [[team.lead,team.handoff,team.end],[team.a,team.leftMid,team.leftEnd],[team.c,team.relay,team.relayEnd]];
  const previous=team.progress;
  const next=cap(previous+dt/(leg===1?1.55:1.7),0,1);
  const reached=leg===1?[team.leftStart,team.rightStart]:[team.leftMid,team.relayStart];
  if(leg===1){updates[1][1]=reached[0];updates[2][1]=reached[1];}
  else updates[2][1]=reached[1];
  const moves=updates.map(([actor,a,b])=>({actor,point:mix(a,b,next)}));
  const ids=new Set(moves.map(m=>m.actor.id));
  const body = game.actors.filter(a=>a.visible!==false&&a.role!=='band'&&!ids.has(a.id)&&a!==team.lead);
  if(moves.some(({actor,point})=>!line(game,actor,point)||
    (actor!==team.lead&&body.some(a=>distance(a,point)<spacing&&distance(a,point)<distance(a,actor)-.0001))))return false;
  team.progress=next;
  for(const {actor,point} of moves){
    if(actor===team.lead&&distance(actor,point)>.001)face(actor,point);
    actor.moving=distance(actor,point)>.001;
    actor.x=point.x;actor.z=point.z;
    if(actor!==team.lead)support(actor,team.lead);
  }
  lift(team,1.35);
  return true;
}

function release(game,a){
  a.y=0;a.moving=false;
  for(const key of ['festivalLead','festivalSupport','festivalLiftReady','festivalLiftElapsed',
    'festivalCarryTargetId','festivalTarget','_festivalRouteRetry'])delete a[key];
  if(a.visible===false||a.drunkIncident)return;
  const home={x:a.homeX,z:a.homeZ};
  if(game.playing&&Number.isFinite(home.x)&&Number.isFinite(home.z)&&distance(a,home)>.22&&setCrowdRoute(a,home,game.actors,false)){
    a.action='return';
  }else a.action='listen';
}

export function clearCrowdSurf(game){
  const teams=plans.get(game);
  if(teams){
    for(const t of teams)for(const a of [t.lead,t.a,t.b,t.c])release(game,a);
  }
  for(const a of game.actors)if(a.festivalCarryTargetId)release(game,a);
  plans.delete(game);
}

function advance(game,t,dt,remaining){
  const {lead,a,b,c}=t;
  t.elapsed+=dt;
  if(![lead,a,b,c].every(o=>member(o)||(o===lead&&o.visible!==false&&!o.drunkIncident&&o.role==='guest'))){
    if(lead.y>.05){if(t.phase!=='land'){t.phase='land';t.elapsed=0;}}
    else return true;
  }
  if(remaining<=.85&&t.phase!=='land'){t.phase='land';t.elapsed=0;}
  if(t.phase==='prepare'){
    const left=walkTo(game,a,t.left,dt),right=walkTo(game,b,t.right,dt);
    const receiver=walkTo(game,c,t.relay,dt);
    if(left)support(a,lead);if(right)support(b,lead);
    if(receiver){c.action='listen';c.moving=false;face(c,lead);}
    if(left&&right&&distance(a,lead)<.84&&distance(b,lead)<.84){
      t.leftStart=xy(a);t.rightStart=xy(b);t.phase='lift';t.elapsed=0;
    }else if(t.elapsed>=3)return true;
    return false;
  }
  const relayWalk=t.phase==='lift'||t.phase==='carry1'||t.phase==='handoff';
  if(relayWalk&&walkTo(game,c,t.relay,dt)){c.action='listen';c.moving=false;face(c,lead);}
  if(t.phase==='lift'){
    lift(t,cap(t.elapsed/.72,0,1)*1.35);
    if(t.elapsed>=.72){t.phase='carry1';t.elapsed=0;t.progress=0;}
  }else if(t.phase==='carry1'){
    if(!carry(game,t,dt,1)){t.phase='land';t.elapsed=0;}
    else if(t.progress===1){t.phase='handoff';t.elapsed=0;}
  }else if(t.phase==='handoff'){
    if(distance(c,t.relay)<=.23&&distance(c,lead)<.9){
      support(c,lead);b.festivalSupport=false;b.action='listen';b.moving=false;
      t.relayStart=xy(c);t.phase='carry2';t.elapsed=0;t.progress=0;
    }else if(t.elapsed>=.75){t.phase='land';t.elapsed=0;}
  }else if(t.phase==='carry2'){
    if(!carry(game,t,dt,2)||t.progress===1){t.phase='land';t.elapsed=0;}
  }else if(t.phase==='land'){
    lift(t,Math.min(lead.y,1.35*cap(1-t.elapsed/.72,0,1)));
    for(const actor of [lead,a,b,c])actor.moving=false;
    if(t.elapsed>=.72)return true;
  }
  return false;
}

export function tickCrowdSurf(game,dt){
  const teams=plans.get(game);
  if(!teams)return;
  const state=game.journey.festival;
  if(state.activeId!=='surf'||!state.remaining){clearCrowdSurf(game);return;}
  for(let i=teams.length-1;i>=0;i--){
    const team=teams[i];
    if(advance(game,team,dt,state.remaining)){
      for(const a of [team.lead,team.a,team.b,team.c])release(game,a);
      teams.splice(i,1);
    }
  }
  if(!teams.length)plans.delete(game);
}


const phases=new Set(['prepare','lift','carry1','handoff','carry2','land']);
const points=['origin','handoff','end','left','leftMid','leftEnd','right','rightMid','relay','relayEnd'];
const starts=['leftStart','rightStart','relayStart'];
const positions=['lead','a','b','c'];
const safePoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<20&&Math.abs(p.z)<20;

export function snapshotCrowdSurf(game){
  const teams=plans.get(game);
  if(game.journey?.festival?.activeId!=='surf'||!teams?.length)return null;
  return {
    version:1,serial:stateSerial(game),
    teams:teams.map(team=>({
      ids:positions.map(key=>team[key].id),
      phase:team.phase,elapsed:team.elapsed,progress:team.progress,leadHeight:team.lead.y||0,
      handed:team.c.festivalSupport===true&&!team.b.festivalSupport,
      ...Object.fromEntries([...points,...starts].filter(key=>team[key]).map(key=>[key,xy(team[key])]))
    }))
  };
}

function validateTeam(game, row, allActors, used){
  if(!row||!phases.has(row.phase)||!Number.isFinite(row.elapsed)||row.elapsed<0||row.elapsed>3.15||
    !Number.isFinite(row.progress)||row.progress<0||row.progress>1||!Number.isFinite(row.leadHeight)||
    row.leadHeight<0||row.leadHeight>1.35||typeof row.handed!=='boolean')return null;
  if(!Array.isArray(row.ids)||row.ids.length!==4||new Set(row.ids).size!==4||
    row.ids.some(id=>typeof id!=='string'||id.length>120||used.has(id)||!allActors.has(id)))return null;
  const actors=row.ids.map(id=>allActors.get(id));
  if(actors.some(a=>!safePoint(a)||a.role!=='guest'||a.visible===false||a.seat||a.waitingSeat||a.drunkIncident||a._partner||!game._walkable(a,false,false)))return null;
  if(points.some(key=>!safePoint(row[key])||!open(game,row[key]))||
    starts.some(key=>row[key]&&(!safePoint(row[key])||!game._walkable(row[key],false,false))))return null;
  if(['lift','carry1','handoff','carry2'].includes(row.phase)&&(!row.leftStart||!row.rightStart)||
    row.phase==='carry2'&&(!row.relayStart||!row.handed)||
    row.handed&&!['carry2','land'].includes(row.phase)||
    row.phase==='prepare'&&row.leadHeight!==0)return null;
  if(distance(row.origin,row.handoff)>1.5||distance(row.origin,row.handoff)<.65||
    distance(row.handoff,row.end)>1.35||distance(row.handoff,row.end)<.6||
    ['left','right'].some(key=>distance(row.origin,row[key])>.64)||
    ['leftMid','rightMid','relay'].some(key=>distance(row.handoff,row[key])>.72)||
    ['leftEnd','relayEnd'].some(key=>distance(row.end,row[key])>.72)||
    row.leftStart&&distance(row.leftStart,row.left)>.24||
    row.rightStart&&distance(row.rightStart,row.right)>.24||
    row.relayStart&&distance(row.relayStart,row.relay)>.24)return null;
  for(const [a,b] of [['origin','handoff'],['handoff','end'],['left','leftMid'],['right','rightMid'],['leftMid','leftEnd'],['relay','relayEnd']]){
    if(!line(game,row[a],row[b]))return null;
  }
  if(row.phase==='carry1'||row.phase==='carry2'){
    const origin=row.phase==='carry1'?row.origin:row.handoff;
    const end=row.phase==='carry1'?row.handoff:row.end;
    if(distance(actors[0],mix(origin,end,row.progress))>.38)return null;
    const [s,e]=row.phase==='carry1'?[row.leftStart,row.leftMid]:[row.leftMid,row.leftEnd];
    if(distance(actors[1],mix(s,e,row.progress))>.4)return null;
    const [carrier,begin,finish]=row.phase==='carry1'?[actors[2],row.rightStart,row.rightMid]:[actors[3],row.relayStart,row.relayEnd];
    if(distance(carrier,mix(begin,finish,row.progress))>.4)return null;
  }else if(['prepare','lift','handoff'].includes(row.phase)&&distance(actors[0],row.phase==='handoff'?row.handoff:row.origin)>.38)return null;
  const t={
    ...Object.fromEntries(positions.map((key,i)=>[key,actors[i]])),
    phase:row.phase,elapsed:row.elapsed,progress:row.progress,leadHeight:row.leadHeight,handed:row.handed,
    ...Object.fromEntries([...points,...starts].filter(key=>row[key]).map(key=>[key,xy(row[key])]))
  };
  if(actors.some(a=>distance(a,t.origin)>7))return null;
  for(const id of row.ids)used.add(id);
  return t;
}

export function restoreCrowdSurf(game,value){
  const state=game.journey?.festival;
  if(!value||value.version!==1||state?.activeId!=='surf'||!(state.remaining>0)||
    value.serial!==state.serial||!Array.isArray(value.teams)||!value.teams.length||value.teams.length>2)return false;
  const actorById=new Map(game.actors.map(actor=>[actor.id,actor])),used=new Set();
  const teams=value.teams.map(row=>validateTeam(game,row,actorById,used));
  if(teams.some(t=>!t))return false;
  for(const t of teams){
    const {lead,a,b,c}=t;
    for(const actor of [lead,a,b,c]){
      claim(actor,t,state.serial,state.duration,actor===lead);
      actor.festivalRemaining=state.remaining;
      actor.moving=false;
      actor._path=[];actor._pathAt=0;
      delete actor._festivalRouteRetry;
    }
    lift(t,t.leadHeight);
    if(t.phase==='prepare'){
      if(distance(a,t.left)<=.22)support(a,lead);
      if(distance(b,t.right)<=.22)support(b,lead);
    }else{
      support(a,lead);
      support(t.handed?c:b,lead);
    }
    const inactive=t.handed?b:c;
    inactive.action='listen';
    inactive.festivalSupport=false;
  }
  plans.set(game,teams);
  return true;
}

