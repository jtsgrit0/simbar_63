import {distance,segment} from './navigation.js';

const TAU=2*Math.PI;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const p=(x,z)=>({x,z});
const mix=(a,b,t)=>p(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t);
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const wallPosition=age=>{
  if(age<4.85)return 0;
  if(age<6.10)return ((age-4.85)/1.25)**1.45;
  if(age<6.28)return 1;
  if(age<6.65)return 1-.30*smooth((age-6.28)/.37);
  if(age<7.14)return .70+.30*smooth((age-6.65)/.49);
  if(age<7.35)return 1;
  return 1-.36*smooth((age-7.35)/.60);
};
const heading=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const position=a=>p(a.x,a.z);
const publicPoint=(g,a)=>g._walkable(a,false,false);
const layout=g=>g.owner===0?'freebird':g.owner===1?'ff':undefined;
const line=(g,a,b)=>publicPoint(g,a)&&publicPoint(g,b)&&segment(a,b,false,false,layout(g));
const physical=a=>a.visible!==false&&a.role!=='band'&&a.role!=='inspector'&&(a.y||0)<.6;
const fresh=(g,a)=>a.role==='guest'&&!a.seat&&!a.waitingSeat&&!a.seatId&&!a.drunkIncident&&!a._partner&&publicPoint(g,a)&&!g.orders.some(o=>o.id===a.id);
const standing=(g,actors)=>actors.filter(a=>fresh(g,a));
export const formationAction=id=>id==='slam'||id==='train'||id==='wall';
export const canForm=(g,id,actors)=>standing(g,actors).length>=(id==='wall'?4:id==='train'?3:2);

function choose(pool,goal,preferred){
  let i=preferred?pool.indexOf(preferred):-1;
  if(i<0){i=0;for(let j=1;j<pool.length;j++)if(distance(pool[j],goal)<distance(pool[i],goal))i=j;}
  return pool.splice(i,1)[0];
}
function assign(pool,goals){
  pool=[...pool];return goals.map(goal=>({id:choose(pool,goal).id,goal}));
}
function safeGoal(g,start,goal){
  return line(g,start,goal);
}
function stop(a){a.moving=false;a.action='listen';a._path=[];a._pathAt=0;a._blocked=0;a.targetX=a.x;a.targetZ=a.z;}
function pointClear(g,a,next,ignore=null,gap=.34){
  return publicPoint(g,next)&&segment(a,next,false,false,layout(g))&&g.actors.every(b=>b===a||b===ignore||!physical(b)||
    distance(next,b)>=gap||distance(next,b)>=distance(a,b)-1e-6);
}
function slide(g,a,dst,dt,speed,{ignore=null,strafe=true}={}){
  const d=distance(a,dst);a.moving=false;if(d<.045)return true;
  const theta=Math.atan2(dst.z-a.z,dst.x-a.x),n=Math.min(d,dt*speed);
  const shifts=strafe?[0,.45,-.45,.9,-.9,1.45,-1.45]:[0];
  for(const shift of shifts){
    const next=p(a.x+n*Math.cos(theta+shift),a.z+n*Math.sin(theta+shift));
    if(!pointClear(g,a,next,ignore))continue;
    a.facing=heading(a,next);a.x=next.x;a.z=next.z;a.moving=n>.001;
    return distance(a,dst)<.1;
  }
  return false;
}
function tag(a,plan,state){
  a.festivalFormation=plan.id;a.festivalPose='idle';a.festivalSerial=state.serial;
  a.festivalDuration=state.duration;a.festivalRemaining=state.remaining;
  delete a.festivalContact;stop(a);
}

function trackPoint(track,s){
  const d=((s%track.length)+track.length)%track.length;
  let lo=0,hi=track.nodes.length-1;
  while(lo+1<hi){const mid=(lo+hi)>>1;if(track.nodes[mid].s<=d)lo=mid;else hi=mid;}
  const a=track.nodes[lo],b=track.nodes[hi];return mix(a,b,(d-a.s)/(b.s-a.s));
}
function makeTracks(g){
  const list=[];
  for(const [cx,cz,rx,rz] of [[5.35,-2.15,2.65,2.45],[5.75,-2.15,2.65,2.45],[5.5,-2.35,2.45,2.65],
    [4.2,-2.15,2.2,2.35],[6.1,-2.1,2.2,2.45],[5.35,-2.0,2.45,2.65],
    [4.6,-2.5,2.55,1.9],[6,-2.7,2.35,1.8],[5.1,-.95,2.6,1.55]]){
    const nodes=[];let length=0;
    for(let i=0;i<=80;i++){
      const t=i*TAU/80,q=p(cx+rx*Math.cos(t),cz+rz*Math.sin(t)),prev=nodes.at(-1);
      if(!publicPoint(g,q)||prev&&!line(g,prev,q)){length=0;break;}
      if(prev)length+=distance(prev,q);
      nodes.push({...q,s:length});
    }
    if(length)list.push({nodes,length});
  }
  return list;
}
function planTrain(g,pool){
  const tracks=makeTracks(g);if(!tracks.length)return null;
  const viable=pool.filter(a=>tracks.some(t=>t.nodes.some(q=>distance(a,q)<3.6)));
  if(viable.length<3)return null;
  const lead=viable[Math.floor(g._random()*viable.length)],sign=g._random()<.5?-1:1;
  const ranked=tracks.map(track=>{
    const near=track.nodes.reduce((a,b)=>distance(lead,b)<distance(lead,a)?b:a);
    const score=distance(lead,near)+.12*g._random();return {track,near,score};
  }).sort((a,b)=>a.score-b.score);
  const {track,near}=ranked[0],members=[],available=pool.filter(a=>a===lead||track.nodes.some(n=>distance(a,n)<3.8));
  const count=Math.min(9,available.length);
  for(let i=0;i<count;i++){
    const q=trackPoint(track,near.s-i*sign*.70),a=choose(available,q,i===0?lead:null);
    members.push({id:a.id,goal:q,index:i});
  }
  if(members.length<3)return null;
  return{id:'train',members,track,origin:near.s,sign,progress:0};
}

function planWall(g,pool){
  let best;
  for(const mid of [5.3,4.9,5.8])for(const range of [3.05,2.6,2.25])for(const top of [-4.7,-4.35,-3.9]){
    const rows=[];
    for(let i=0;i<10;i++){
      const z=top+i*.54,l=p(mid-range,z),r=p(mid+range,z),a=p(mid-.30,z),b=p(mid+.30,z);
      if(!safeGoal(g,l,a)||!safeGoal(g,r,b))break;
      rows.push({l,r,a,b});
    }
    if(rows.length>=2&&(!best||rows.length>best.rows.length))best={rows,mid};
  }
  if(!best)return null;
  const n=Math.min(best.rows.length,Math.floor(pool.length/2)),rows=best.rows.slice(Math.floor((best.rows.length-n)/2),Math.floor((best.rows.length-n)/2)+n);
  const points=rows.flatMap(y=>[y.l,y.r]),chosen=assign(pool,points);
  chosen.forEach((item,i)=>{const lane=rows[i>>1];item.hit=i%2?lane.b:lane.a;item.side=i%2?1:-1;item.row=i>>1;});
  return{id:'wall',members:chosen};
}

function planSlam(g,pool){
  const centers=pool.filter(a=>pool.some(b=>b!==a&&distance(a,b)<2.3)).sort((a,b)=>a.x-b.x);
  if(!centers.length)return null;
  const rotate=Math.floor(g._random()*centers.length);
  let best;
  for(let i=0;i<centers.length;i++){
    const c=centers[(i+rotate)%centers.length],pairs=[],usable=g.actors.filter(a=>physical(a)&&!pool.includes(a));
    for(let j=0;j<8;j++){
      const k=j*TAU/8,cx=c.x+Math.cos(k)*1.05,cz=c.z+Math.sin(k)*1.05,dx=-Math.sin(k),dz=Math.cos(k);
      const l=p(cx-dx*.46,cz-dz*.46),r=p(cx+dx*.46,cz+dz*.46),a=p(cx-dx*.21,cz-dz*.21),b=p(cx+dx*.21,cz+dz*.21);
      if(!line(g,l,r)||usable.some(other=>distance(other,l)<.38||distance(other,r)<.38)||
        pairs.some(q=>[q.l,q.r].some(pt=>distance(pt,l)<.46||distance(pt,r)<.46)))continue;
      pairs.push({l,r,a,b});
    }
    if(!pairs.length)continue;
    const close=pool.filter(a=>distance(a,c)<4.1);
    if(close.length<2)continue;
    const count=Math.min(pairs.length,Math.floor(close.length/2),6),score=count*2+Math.max(0,3-distance(c,pool.find(a=>a!==c&&distance(a,c)<2.3)));
    if(!best||score>best.score)best={pairs:pairs.slice(0,count),close,score};
  }
  if(!best)return null;
  const chosen=assign(best.close,best.pairs.flatMap(q=>[q.l,q.r]));
  chosen.forEach((item,i)=>{const pair=best.pairs[i>>1];item.hit=i%2?pair.b:pair.a;item.row=i>>1;item.side=i%2?1:-1;});
  return{id:'slam',members:chosen};
}

export function planFormation(g,id,actors){
  const group=standing(g,actors);
  if(group.length<(id==='wall'?4:id==='train'?3:2))return null;
  return id==='train'?planTrain(g,group):id==='wall'?planWall(g,group):planSlam(g,group);
}
export function startFormation(g,plan){
  g._festivalFormation=plan;
  const state=g.journey.festival;
  for(const m of plan.members){const a=g.actors.find(x=>x.id===m.id);if(a)tag(a,plan,state);}
}
export function cancelFormation(g,{disperse=false}={}){
  const plan=g._festivalFormation;g._festivalFormation=null;
  const placed=[];
  for(const a of g.actors.filter(x=>x.festivalFormation)){
    delete a.festivalFormation;delete a.festivalPose;delete a.festivalContact;
    if(!physical(a)||a.drunkIncident||a.role!=='guest')continue;
    stop(a);
    if(!disperse||!g.playing)continue;
    const angle=g._random()*TAU;
    let dst=null;
    for(const radius of [2.0,1.5,1.0,.65]){
      for(let i=0;i<20;i++){
        const theta=angle+i*TAU/20,q=p(a.x+Math.cos(theta)*radius,a.z+Math.sin(theta)*radius);
        if(!line(g,a,q)||placed.some(t=>distance(t,q)<.54)||g.actors.some(b=>b!==a&&physical(b)&&distance(b,q)<.43))continue;
        dst=q;break;
      }
      if(dst)break;
    }
    if(!dst)continue;
    placed.push(dst);
    a.homeX=a.targetX=dst.x;a.homeZ=a.targetZ=dst.z;a._path=[dst];a._pathAt=0;a._floorRoute=false;
    a.action='return';a.moving=true;a.behavior='listen';
  }
  return plan;
}
export function tickFormation(g,dt){
  const plan=g._festivalFormation,state=g.journey.festival;
  if(!plan||plan.id!==state.activeId)return;
  const age=state.duration-state.remaining,byId=new Map(g.actors.map(a=>[a.id,a])),group=plan.members.filter(m=>fresh(g,byId.get(m.id)||{}));
  if(plan.id==='train'){
    const train=group.filter(m=>m.index===0||group.some(n=>n.index===m.index-1));
    const lead=byId.get(train[0]?.id);
    if(age>3.35&&lead&&train[0].index===0)plan.progress+=dt*2.05;
    for(const m of train){
      const a=byId.get(m.id),pos=plan.origin+plan.sign*(plan.progress-m.index*.70),target=trackPoint(plan.track,pos),prev=byId.get(plan.members[m.index-1]?.id);
      slide(g,a,target,dt,age<3.35?2.35:2.65);
      const close=prev&&age>=3.35&&distance(a,prev)>.38&&distance(a,prev)<=.95;
      a.festivalPose=close?'reach':a.moving?'walk':'idle';
      if(close){a.festivalContact=position(prev);a.facing=heading(a,prev);}else delete a.festivalContact;
      if(age>=3.35&&(a.moving||close))a.festivalAction=plan.id;
    }
  }else{
    const wall=plan.id==='wall';
    const beat=wall?(age>=5.89&&age<6.28?1:age>=6.96&&age<7.36?2:0):0;
    let waveX=0,waveZ=0,contacts=0;
    for(const m of group){
      const a=byId.get(m.id),mate=group.find(m2=>m2.row===m.row&&m2.side!==m.side),b=byId.get(mate?.id);
      const arranged=wall?0:m.row===0?0:1.75+(m.row-1)*.88;
      if(age<arranged||!b){a.festivalPose='idle';continue;}
      const charge=wall?age-4.85:age-arranged-.65;
      const contact=wall?wallPosition(age):Math.max(0,Math.sin(Math.max(0,charge)*4.5));
      const valid=charge>=0;
      const target=valid?mix(m.goal,m.hit,contact):m.goal;
      slide(g,a,target,dt,wall?(valid?4.55:2.65):2.7,{strafe:!valid||wall&&contact<.83});
      const gap=distance(a,b);
      if(gap<1.15||wall&&age>4.30&&age<8)a.facing=heading(a,b);
      const hit=valid&&contact>.62&&(!wall||beat)&&gap<1.05;
      if(wall&&hit){waveX+=(a.x+b.x)*.5;waveZ+=(a.z+b.z)*.5;contacts++;}
      a.festivalPose=hit?'slam':a.moving?'walk':'idle';
      if(hit||age-arranged>.12)a.festivalAction=plan.id;
    }
    if(beat&&contacts>=2&&!(plan.wallBeatMask&beat)){
      plan.wallBeatMask=(plan.wallBeatMask||0)|beat;
      (plan.wallWaves??=[]).push({beat,time:g.elapsed,x:waveX/contacts,z:waveZ/contacts});
    }
  }
}



export function snapshotFormation(g){
  const plan=g._festivalFormation;
  return plan&&plan.id===g.journey.festival.activeId?plan:null;
}
export function restoreFormation(g,raw){
  const state=g.journey.festival;
  const id=state.activeId;
  if(!formationAction(id)||!raw||raw.id!==id||!Array.isArray(raw.members)||raw.members.length>20)return false;
  const validPoint=q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.z)&&Math.abs(q.x)<12&&Math.abs(q.z)<10&&publicPoint(g,q);
  const members=[],seen=new Set();
  for(const item of raw.members){
    const a=g.actors.find(x=>x.id===item?.id);
    if(!a||seen.has(a.id)||!fresh(g,a)||!validPoint(item.goal))return false;
    seen.add(a.id);
    const m={id:a.id,goal:p(item.goal.x,item.goal.z)};
    if(id==='train'){
      if(item.index!==members.length||item.index>8)return false;
      m.index=item.index;
    }else{
      if(item.row!==(members.length>>1)||item.side!==(members.length%2?1:-1)||
        !validPoint(item.hit)||!line(g,m.goal,item.hit)||distance(m.goal,item.hit)>3.5)return false;
      m.hit=p(item.hit.x,item.hit.z);m.row=item.row;m.side=item.side;
    }
    members.push(m);
  }
  const plan={id,members};
  if(id==='wall')plan.wallBeatMask=(Number(raw.wallBeatMask)||0)&3;
  if(id==='train'){
    if(members.length<3||![-1,1].includes(raw.sign)||!Number.isFinite(raw.progress)||raw.progress<0||raw.progress>30||
      !Number.isFinite(raw.origin)||!Array.isArray(raw.track?.nodes)||raw.track.nodes.length!==81)return false;
    const nodes=[];
    for(const q of raw.track.nodes){
      const prev=nodes.at(-1);
      if(!validPoint(q)||!Number.isFinite(q.s)||(!prev&&q.s!==0)||
        prev&&(!line(g,prev,q)||q.s<=prev.s||q.s-prev.s>.5||Math.abs(q.s-prev.s-distance(prev,q))>.002))return false;
      nodes.push({...p(q.x,q.z),s:q.s});
    }
    const length=nodes.at(-1).s;
    if(length<8||length>23||distance(nodes[0],nodes.at(-1))>.01||raw.origin<0||raw.origin>length)return false;
    Object.assign(plan,{track:{nodes,length},sign:raw.sign,origin:raw.origin,progress:raw.progress});
  }else if(members.length<(id==='wall'?4:2)||members.length%2)return false;
  g._festivalFormation=plan;
  for(const item of members){
    const a=g.actors.find(x=>x.id===item.id);
    if(a.festivalFormation!==id)tag(a,plan,state);
  }
  return true;
}
