import {distance,walkable,setRoute,move} from './navigation.js';

const points=[
  [1.3,-1.8],[2.3,-1.35],[3.4,-.95],[4.6,-.7],[5.8,-.85],[7.0,-1.25],[7.9,-1.87],
  [2.2,-2.8],[3.55,-2.13],[4.7,-2.05],[5.9,-2.39],[7.15,-2.75]
].map(([x,z])=>({x,z}));
const anchors=[{x:3.75,z:-2.6},{x:5.1,z:-2.95},{x:4.55,z:-3.3}];
const modes=['jump','dance','horns'];
const period=24;
const duration=16;
const stage={x:5.6,z:3.5};
const face=(a,p)=>{a.facing=Math.atan2(p.x-a.x,p.z-a.z);};
const snapshot=a=>({x:a.x,z:a.z});
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

export function crowdSlot(age,night){
  const start=4.15+(night-1)%3*.95,turn=Math.floor((age-start)/period);
  if(turn<0||age>169)return null;
  const at=start+turn*period,t=age-at;
  if(t>=duration)return null;
  const action=modes[(turn+night-1)%3];
  return {id:night+':'+turn,turn,at,action,ends:at+duration};
}

export function createGuestCrowd({crowd,actors,player,night}){
  let wave=null,seen=null,returns=[],lastEcho=null;
  const occupied=(p,except)=>actors.some(a=>a!==except&&a.visible!==false&&a.role!=='band'&&distance(a,p)<.44);
  function stop(actor){
    actor.moving=false;actor._path=[];actor._pathAt=0;actor.targetX=actor.x;actor.targetZ=actor.z;
    actor.action='listen';
  }
  function clearPose(actor){
    if(!actor.crowdPulse)return;
    for(const k of ['crowdPulse','festivalAction','festivalRemaining','festivalDuration'])delete actor[k];
  }
  function clear(returnHome=false){
    if(wave)for(const r of wave.members){
      clearPose(r.actor);stop(r.actor);
      if(returnHome&&distance(r.actor,r.origin)>.6&&walkable(r.origin)&&!occupied(r.origin,r.actor)){
        if(setRoute(r.actor,r.origin,actors,false)){r.actor.action='walk';returns.push({actor:r.actor,origin:r.origin,timeout:3.2});}
      }
    }
    wave=null;lastEcho=null;
    if(!returnHome){for(const r of returns)stop(r.actor);returns=[];}
  }
  function begin(slot,age){
    if(age-slot.at>4)return;
    const order=[...points].sort((a,b)=>{
      const f=anchors[(night+slot.turn)%anchors.length];
      return distance(a,f)-distance(b,f);
    });
    const members=[];
    const pool=crowd.filter(a=>a.visible&&a.role==='guest'&&!a.waitingSeat&&!a.seatId&&walkable(a)&&!a.festivalAction&&!returns.some(r=>r.actor===a));
    for(const dst of order){
      if(members.length>=8)break;
      if(!walkable(dst)||occupied(dst)||members.some(m=>distance(m.target,dst)<.68))continue;
      const nearby=pool.filter(a=>!members.some(m=>m.actor===a)&&distance(a,dst)>.68&&distance(a,dst)<4.8);
      nearby.sort((a,b)=>Math.abs(distance(a,dst)-2.5)+a.willJoin*.4-(Math.abs(distance(b,dst)-2.5)+b.willJoin*.4));
      for(const a of nearby.slice(0,3)){
        if(!setRoute(a,dst,actors,false))continue;
        const index=members.length,origin=snapshot(a);
        a.action='walk';
        members.push({actor:a,target:dst,origin,starts:slot.at+index*.19,hold:0,ready:false});
        break;
      }
    }
    if(members.length<5){
      for(const a of pool.filter(a=>!members.some(m=>m.actor===a)&&distance(a,anchors[0])<4.7).slice(0,7-members.length)){
        const index=members.length,p=snapshot(a);members.push({actor:a,target:p,origin:p,starts:slot.at+.23*index,hold:0,ready:true});
      }
    }
    const openAnchor=anchors.find(p=>walkable(p)&&!occupied(p,player)&&!members.some(r=>distance(p,r.target)<.65));
    const joinSpot=openAnchor||{x:3.7,z:-3.6};
    if(members.length>=3)wave={...slot,members,joinSpot,joined:false,moving:0,reacting:0,startedAt:age,first:null};
    else for(const r of members)stop(r.actor);
  }
  function tick(age,dt,blocked){
    if(blocked){if(wave||returns.length)clear();return null;}
    for(const r of returns){
      r.timeout-=dt;
      if(r.timeout<=0||move(r.actor,dt,1.7,actors))stop(r.actor);
    }
    returns=returns.filter(r=>r.timeout>0&&r.actor.action==='walk');
    const slot=crowdSlot(age,night);
    if(wave?.id!==slot?.id)clear(true);
    if(slot&&slot.id!==seen){seen=slot.id;begin(slot,age);}
    if(!wave)return null;
    let moving=0,reacting=0;
    for(const [index,r] of wave.members.entries()){
      if(age<r.starts)continue;
      const a=r.actor;
      if(!r.ready){
        if(move(a,dt,2.35,actors)||age>=wave.at+3.5){stop(a);r.ready=true;r.hold=age;}
        else{if(a.moving)moving++;continue;}
      }
      face(a,stage);
      const offset=age-wave.at-index*.17;
      const downbeat=offset>.28&&(offset%2.7)<2.13;
      const echo=lastEcho&&age>=lastEcho.at+index*.13&&age<lastEcho.at+2.8+index*.13;
      if(downbeat||echo){
        a.action='idle';a.crowdPulse=(echo?lastEcho.value:index%3===0?1.32:1.09);
        a.festivalAction=wave.action;a.festivalDuration=3;a.festivalRemaining=1;
        reacting++;wave.first??=a;
      }else{clearPose(a);a.action='sway';}
    }
    wave.moving=moving;wave.reacting=reacting;
    return wave;
  }
  function join(age){
    if(!wave||wave.joined||age>=wave.ends-1.5||distance(player,wave.joinSpot)>1.7)return null;
    wave.joined=true;lastEcho={at:age,value:1.66};
    return wave.action;
  }
  function invitation(age){
    if(!wave||wave.joined||age>=wave.ends-3||age<wave.at+.8||(!wave.reacting&&!wave.moving))return null;
    return wave;
  }
  return {tick,clear,join,invitation,get current(){return wave;}};
}
