import {launchPreparedDesk} from './native_test_workflow.mjs';
import assert from 'node:assert/strict';
import {SimBarGame,Booking} from './WebGLTemplate/FastGame/core.js';

const storage={getItem:()=>null,setItem:()=>{}};
const g=new SimBarGame({storage,seed:12});
g.journey.booking=Booking.newDeskPlan(1,0);g.act('start');launchPreparedDesk(g);
while(g.phase==='guide')g.act('guide');
const raw=JSON.parse(g.exportSave()),cast=raw.native.actors;
const sample=cast.find(a=>a.role==='guest'&&a.action!=='queue'&&a.slot<6);
assert(sample);
sample.behavior=sample.action='mosh';sample._pitPhaseOffset=2.17;
const previous={x:sample.x,z:sample.z};
const resumed=new SimBarGame({storage,seed:12});
assert(resumed.importSave(raw));resumed.act('continue');
const a=resumed.actors.find(x=>x.id===sample.id);
assert(a&&a.action!=='mosh'&&a.behavior!=='mosh');
assert.equal(a.x,previous.x);assert.equal(a.z,previous.z);
const checked=new Set();
for(let t=0;t<100;t++){
  const keys=new Map(resumed.actors.filter(a=>a.role==='guest').map(a=>[a.id,{x:a.x,z:a.z}]));
  resumed.tick(.05);
  for(const a of resumed.actors.filter(a=>a.role==='guest'&&keys.has(a.id))){
    const p=keys.get(a.id);assert(Math.hypot(a.x-p.x,a.z-p.z)<.15);
    assert(a.action!=='mosh');if(a.action==='return')checked.add(a.id);
  }
}
assert(resumed.actors.some(a=>a.id===sample.id));
console.log('PASS: legacy pit save preserves cast and coordinates, and removes automatic mosh without teleporting arrivals.');
