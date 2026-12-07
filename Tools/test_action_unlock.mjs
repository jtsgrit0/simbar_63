import assert from 'node:assert/strict';
import {SimBarGame} from './WebGLTemplate/FastGame/core.js';
import {Festival} from './WebGLTemplate/FastGame/festival.js';
import {Inspection} from './WebGLTemplate/FastGame/inspection.js';
import {walkable,distance,FF_LAYOUT} from './WebGLTemplate/FastGame/navigation.js';
import {launchPreparedDesk} from './native_test_workflow.mjs';

const starters=['horns','headbang','airguitar','dance','encore'];
const gated={jump:[.08,0],skank:[.08,0],flash:[.08,0],slam:[.08,0],sing:[.15,0],train:[.15,45],wall:[.30,90],surf:[.40,115]};
const storage=()=>{const data=new Map();return{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v))};};
function launch(owner){
  const g=new SimBarGame({storage:storage(),seed:41});
  assert(g.act('owner',{index:owner}).success);g.journey.tutorialComplete=true;
  assert(g.act('start').success);launchPreparedDesk(g);
  assert.equal(g.phase,'playing');return g;
}

for(const owner of [0,1,2]){
  const g=launch(owner);
  for(const id of starters)assert.deepEqual(g.festivalUnlock(id),{unlocked:true,performance:0,elapsed:0});
  for(const [id,[performance,elapsed]] of Object.entries(gated)){
    g.journey.secondsLeft=180-elapsed;
    g.state.performance=performance-.0001;g.state.satisfaction=1;
    assert.deepEqual(g.festivalUnlock(id),{unlocked:false,performance,elapsed});
    const festival=structuredClone(g.journey.festival);
    assert.equal(g.act('festival',{id}).code,'festival_locked',id);
    assert.deepEqual(g.journey.festival,festival,'Locked actions do not consume cooldown or change activity');
    g.state.performance=performance;g.state.satisfaction=0;
    if(elapsed){
      g.journey.secondsLeft=180-elapsed+.05;assert.equal(g.festivalUnlock(id).unlocked,false);
      g.journey.secondsLeft=180-elapsed;
    }
    assert.equal(g.festivalUnlock(id).unlocked,true,'Both conditions at the exact boundary without satisfaction');
  }
  g.journey.secondsLeft=65;
  for(const score of Object.values(g.journey.feedback.guests))score.enjoyedSeconds=38;
  g._refreshFeedback();assert(g.state.performance>=.4);assert(g.state.satisfaction<.2);
  assert(Object.keys(gated).every(id=>g.festivalUnlock(id).unlocked));
  for(const score of Object.values(g.journey.feedback.guests))score.enjoyedSeconds=0;
  g._refreshFeedback();assert.equal(g.state.performance,0);
  assert(Object.keys(gated).every(id=>g.festivalUnlock(id).unlocked),'The earned action stays open in the same show');
  const restored=new SimBarGame({storage:storage()});
  assert(restored.importSave(g.exportSave()));assert(restored.act('continue').success);assert.equal(restored.owner,owner);
  assert(Object.keys(gated).every(id=>restored.festivalUnlock(id).unlocked),'The latch must survive save and continue');
  for(const actor of restored.actors)if(['guest','seated'].includes(actor.role))actor.moving=true;
  const noAction=structuredClone(restored.journey.festival);
  assert.equal(restored.act('festival',{id:'horns'}).code,'unavailable');
  assert.deepEqual(restored.journey.festival,noAction,'Empty participation must not produce an accepted action');
  restored._newNight();
  assert(Object.keys(gated).every(id=>!restored.festivalUnlock(id).unlocked),'A new show starts without prior unlocks');
}
assert.equal(Festival.sanitize({}).unlockMask,0);
assert.equal(Festival.sanitize({unlockMask:-1}).unlockMask,0);

const ENTRY={x:8.7,z:-5.4};
const stop=(id,p)=>({id,role:'guest',visible:true,moving:false,x:p.x,z:p.z,y:0});
const stalls=[];
for(const kind of ['normal','occupied-posts','occupied-exit']){
  const actors=[],alreadyPresent=[];
  if(kind==='occupied-posts')for(const x of [8.7,8.05,7.4])for(const z of [-2.9,-3.65,-4.4,-5.05]){
    if(walkable({x,z},false,false,FF_LAYOUT.id)&&distance({x,z},ENTRY)>=.6)actors.push(stop('post-'+actors.length,{x,z}));
  }
  const ledger=Inspection.create({session:1,day:1,owner:1,seed:1});ledger.triggerAt=55;
  let introduced=false,finished=0,visits=0,unreached=false;
  for(let frame=0;frame<3600;frame++){
    const at=frame*.05;
    if(kind==='occupied-exit'&&!introduced&&actors.filter(a=>a.role==='inspector'&&a.status==='watching').length===3){
      actors.push(stop('door-blocker',ENTRY));introduced=true;
    }
    const notices=Inspection.tick(ledger,.05,{actors,owner:1,playing:true,showElapsed:at});
    if(notices.includes('arrived'))visits++;
    if(notices.includes('done')){finished=at;unreached=ledger.officers.some(a=>distance(a,ENTRY)>.15);}
    if(ledger.phase==='done'&&at>55)break;
    if(kind==='occupied-posts'&&actors.some(a=>a.role==='inspector'&&a.visible))alreadyPresent.push(at);
  }
  assert(finished>55&&finished<87,kind);
  assert.equal(actors.filter(a=>a.role==='inspector').length,0);
  assert.equal(Inspection.view(ledger,actors).freezePerformers,false);
  assert(ledger.frozenSeconds<=24.001,kind);
  assert.equal(visits,1,kind);
  if(kind==='normal'){assert(!unreached);assert(ledger.frozenSeconds<20);}
  if(kind==='occupied-exit'){assert(introduced);assert(unreached);}
  if(kind==='occupied-posts'){assert(alreadyPresent.length>0);assert(ledger.frozenSeconds>=20);}
  stalls.push({kind,frozenSeconds:+ledger.frozenSeconds.toFixed(2),finished});
}
console.log(JSON.stringify({passed:true,venues:3,checks:['thresholds','exact boundary','no satisfaction gate','persistence','new night reset','actual participation','normal routes','crowded route recovery'],stalls}));
