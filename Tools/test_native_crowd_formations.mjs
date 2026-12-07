import assert from 'node:assert/strict';
import {SimBarGame} from './WebGLTemplate/FastGame/core.js';
import {Festival} from './WebGLTemplate/FastGame/festival.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const memory=()=>{const data=new Map();return{getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,String(value))};};
function start(owner,seed,show='freewill'){
  const g=new SimBarGame({storage:memory(),seed});
  g.act('owner',{index:owner});g.journey.tutorialComplete=true;
  if(show==='double')Object.assign(g.journey,{day:3,completedNights:2});
  g.act('start');
  if(!g.act('selectShow',{showId:show}).success)g.act('deskSelect',{selected:true});
  g.act('deskWork',{task:0});g.act('deskWork',{task:1});
  assert(g.act('launch').success);
  g.journey.crowdSeed=seed;g._buildActors();
  g.journey.festival.unlockMask=255;
  return g;
}
assert.equal(Festival.actions.find(x=>x.id==='slam').cooldown,40);
assert.equal(Festival.actions.find(x=>x.id==='train').cooldown,44);
assert.equal(Festival.actions.find(x=>x.id==='wall').cooldown,45);
assert.equal(Festival.actions.find(x=>x.id==='wall').ko,'\uc6d4\uc624\ub370');
assert.equal(Festival.actions.find(x=>x.id==='wall').icon,'\u{1f9f1}');
assert.equal(Festival.actions.find(x=>x.id==='train').ko,'\uae30\ucc28');
assert(!Festival.actions.some(x=>x.id==='mosh'));
const legacy=Festival.sanitize({activeId:'mosh',duration:9,remaining:4,globalRemaining:4,cooldowns:{mosh:14,horns:3}});
assert.equal(legacy.activeId,'');assert.equal(legacy.remaining,0);assert.equal(legacy.cooldowns.train,14);assert.equal(legacy.cooldowns.horns,3);

for(const owner of [0,1,2]){
  const leaders=new Set();
  for(const id of ['slam','train','wall'])for(const seed of [1,5,17]){
    let g=start(owner,seed);
    const definition=Festival.actions.find(a=>a.id===id),originalIds=g.actors.map(a=>a.id);
    assert(g.canFestivalParticipate(id),JSON.stringify({owner,id,seed}));
    assert.equal(g.act('festival',{id}).success,true,JSON.stringify({owner,id,seed}));
    assert.equal(g.festival.cooldowns[id],definition.cooldown);
    assert.equal(g.act('festival',{id}).code,'festival_cooldown');
    const plan=g._festivalFormation,participants=plan.members.map(m=>m.id);
    assert(!participants.some(x=>g.orders.some(o=>o.id===x)));
    if(id==='train')leaders.add(plan.members[0].id);
    if(id==='wall')assert.equal(plan.members.filter(m=>m.side===-1).length,plan.members.filter(m=>m.side===1).length);
    const states=new Map(),bumped=new Set(),linked=new Set(),paths=new Set();
    let lineCount=0,maxLinks=0,early=0,released=0;
    const wallBeats=new Map();
    for(let tick=0;tick<Math.ceil((definition.duration+.7)*20);tick++){
      if(tick===40&&seed===1){
        g.act('pause');const prior=structuredClone(g.journey.festival);g.tick(.8);assert.deepEqual(g.journey.festival,prior);
        const lastPosition=g.actors.filter(a=>participants.includes(a.id)).map(a=>[a.id,a.x,a.z,a.appearanceId]);
        const copy=new SimBarGame({storage:memory(),seed:1});
        assert(copy.importSave(g.exportSave()));copy.act('continue');
        assert.deepEqual(copy.journey.festival,prior);
        assert.deepEqual(copy.actors.filter(a=>participants.includes(a.id)).map(a=>[a.id,a.x,a.z,a.appearanceId]),lastPosition);
        g=copy;
      }
      g.tick(.05);
      for(const wave of g._festivalFormation?.wallWaves||[])wallBeats.set(wave.beat,wave.time);
      const actors=g.actors.filter(a=>participants.includes(a.id)),age=tick*.05;
      assert(g.actors.length>=originalIds.length,'Formation removed a patron');
      for(const a of actors){
        assert(g._walkable(a,false,false),JSON.stringify({owner,id,seed,a:a.id,x:a.x,z:a.z}));
        const prev=states.get(a.id);if(prev)assert(distance(a,prev)<.27,'Formation teleported a patron');
        states.set(a.id,{x:a.x,z:a.z});
        if(a.festivalPose==='slam')bumped.add(a.id);
        if(a.festivalPose==='reach'&&a.festivalContact){
          linked.add(a.id);
          assert(distance(a,a.festivalContact)>.35&&distance(a,a.festivalContact)<1.04);
        }
      }
      if(age<1.5)early=Math.max(early,actors.filter(a=>a.festivalAction===id).length);
      if(id==='wall'&&age>3&&age<5.5)lineCount=Math.max(lineCount,plan.members.filter(m=>distance(m.goal,actors.find(a=>m.id===a.id))<.38).length);
      if(id==='train'&&age>4){
        const lead=actors.find(a=>a.id===participants[0]);paths.add(Math.floor(lead.x)+':'+Math.floor(lead.z));
        maxLinks=Math.max(maxLinks,actors.filter(a=>a.festivalPose==='reach').length);
      }
      if(!g.festival.activeId)released=Math.max(released,actors.filter(a=>a.action==='return').length);
    }
    const debug=JSON.stringify({owner,id,seed,early,bumped:bumped.size,linked:linked.size,lineCount,maxLinks,paths:paths.size,released});
    if(id==='slam'){assert.equal(early,2,debug);assert(bumped.size>=4,debug);}
    if(id==='train'){assert(paths.size>=4&&linked.size>=3&&maxLinks>=2&&released>=3,debug);}
    if(id==='wall'){assert.deepEqual([...wallBeats.keys()],[1,2],debug);assert(wallBeats.get(2)-wallBeats.get(1)>.65,debug);assert(lineCount>=Math.max(4,Math.floor(participants.length*.60))&&bumped.size>=4&&released>=4,debug);}
    assert.equal(g.festival.activeId,'');assert(g.actors.every(a=>!a.festivalFormation&&!a.festivalContact));
  }
  assert(leaders.size>=2,'Train reused the same leader for every seed');
}
const g=start(1,47,'double');
for(let i=0;i<100;i++)g.tick(.05);
assert(!g.actors.some(a=>a.festivalLead||a.festivalSupport||a.action==='mosh'||a.y>.1&&a.role==='guest'),'Double show still plays a fixed pit or fixed surf automatically');
console.log('Verified alternate train leaders, curved shoulder-linked movement, staged slam and wall contact, random dispersal, safe saves and no fixed pit.');

