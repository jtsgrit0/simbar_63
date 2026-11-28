import assert from 'node:assert/strict';
import {SimBarGame} from './WebGLTemplate/FastGame/core.js';
import {PET_VIP_SEATS} from './WebGLTemplate/FastGame/owner-venues.js';
import {pixelFacing} from './WebGLTemplate/FastGame/world.js';
const memory=()=>{const store=new Map();return{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};};
function open(owner,seed){
  const g=new SimBarGame({storage:memory(),seed});
  assert(g.act('owner',{index:owner}).success);assert(g.act('start').success);
  assert(g.act('selectShow',{showId:'freewill'}).success);
  assert(g.act('deskWork',{task:0}).success);assert(g.act('deskWork',{task:1}).success);
  assert(g.act('launch').success);while(g.phase==='guide')g.act('guide');return g;
}
const vip=g=>g.actors.filter(a=>PET_VIP_SEATS[a.seatId]);
const seated=g=>vip(g).filter(a=>a.role==='seated');
function tickToSeats(g){
  let moved=false;
  for(let i=0;i<75&&seated(g).length<2;i++){g.tick(.4);moved||=vip(g).some(a=>a.moving||a.role==='seated');}
  assert.equal(seated(g).length,2,JSON.stringify(vip(g).map(a=>[a.id,a.action,a.x,a.z])));
  return moved;
}
for(const seed of [1,6,16,27]){
  const g=open(2,seed),attendance=g.festival.liveAttendance;
  assert.equal(vip(g).length,0);
  g.journey.completedNights=12;g.state.money=20000;
  const initialOrders=g.orders.map(o=>o.id);
  assert(g.act('upgrade',{index:2}).success);
  assert.deepEqual(g.orders.map(o=>o.id),initialOrders);
  assert(vip(g).every(a=>a.role==='guest'&&a.action==='to-vip'));
  g.save();
  const walking=new SimBarGame({storage:g.storage});assert(walking.act('continue').success);
  assert(tickToSeats(walking),'At least one VIP guest must walk to their chair');
  assert.equal(walking.festival.liveAttendance,attendance);
  assert.deepEqual(seated(walking).map(a=>a.seatId).sort(),Object.keys(PET_VIP_SEATS));
  for(const a of seated(walking)){
    const s=PET_VIP_SEATS[a.seatId];assert.deepEqual([a.x,a.z],[s.x,s.z]);
    assert(!walking.orders.some(o=>o.id===a.id));assert.equal(pixelFacing(a,'seated','listen',{owner:2}),s.direction);
  }
  const occupants=seated(walking).map(a=>[a.id,a.seatId]).sort();
  for(const i of [2,3]){assert(walking.act('upgrade',{index:2}).success);assert.equal(walking.state.upgrades[2],i);}
  assert.deepEqual(seated(walking).map(a=>[a.id,a.seatId]).sort(),occupants);
  walking.save();
  const resumed=new SimBarGame({storage:walking.storage});assert(resumed.act('continue').success);
  assert.deepEqual(seated(resumed).map(a=>[a.id,a.seatId]).sort(),occupants);
  resumed.journey.secondsLeft=.01;resumed.tick(.05);assert.equal(resumed.phase,'closing');
  for(let i=0;i<160&&vip(resumed).some(a=>a.visible);i++)resumed.tick(.5);
  assert(vip(resumed).every(a=>!a.visible),'VIP guests must be able to leave');
}
for(const owner of [0,1]){
  const g=open(owner,1);g.journey.completedNights=12;g.state.money=20000;
  assert(g.act('upgrade',{index:2}).success);g.tick(5);assert.equal(vip(g).length,0);
}
const legacy=open(2,21);legacy.state.upgrades[2]=1;legacy.save();
const migrated=new SimBarGame({storage:legacy.storage});assert(migrated.act('continue').success);assert(tickToSeats(migrated));
const next=open(2,28);next.state.upgrades[2]=1;next._newNight();assert.equal(seated(next).length,2);
console.log('Verified Pet Sounds VIP travel, saved seats and exits across four audiences; other venues unchanged.');
