
import assert from 'node:assert/strict';
import {SimBarGame} from './WebGLTemplate/FastGame/core.js';
import {canCrowdSurf,clearCrowdSurf,restoreCrowdSurf,snapshotCrowdSurf} from './WebGLTemplate/FastGame/festival-surf.js';
import {distance} from './WebGLTemplate/FastGame/navigation.js';

function show(owner,seed){
  const data=new Map();
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v))};
  const game=new SimBarGame({storage,seed:42});
  game.act('owner',{index:owner});
  game.journey.tutorialComplete=true;
  game.act('start');
  game.act('selectShow',{showId:'freewill'});
  game.act('deskWork',{task:0});
  game.act('deskWork',{task:1});
  game.act('launch');
  game.journey.crowdSeed=seed;
  game._buildActors();
  game.journey.orders=[];
  game.journey.festival.unlockMask=255;
  return game;
}

const surfState=game=>game.journey.festival;
const runners=game=>game.actors.filter(a=>a.festivalCarryTargetId);
function record(game, tracks){
  for(const [id,result] of tracks){
    const lead=game.actors.find(a=>a.id===id);
    if(lead.y<=.07)continue;
    result.height=Math.max(result.height,lead.y);
    result.travel=Math.max(result.travel,distance(lead,result.origin));
    const support=game.actors.filter(a=>a.festivalSupport && a.festivalCarryTargetId===id);
    assert.equal(support.length,2,`exactly two current carriers for ${id}`);
    for(const a of support)result.carriers.add(a.id);
  }
}
function assertRoundtrip(game,snapshot,owner){
  const copy=show(owner,1);
  copy.actors=structuredClone(game.actors);
  copy.journey.festival=structuredClone(surfState(game));
  clearCrowdSurf(copy);
  const invalid=structuredClone(snapshot);
  invalid.teams[0].ids[1]=invalid.teams[0].ids[0];
  assert.equal(restoreCrowdSurf(copy,invalid),false);
  assert.equal(runners(copy).length,0);
  invalid.teams[0].ids[1]=snapshot.teams[0].ids[1];
  invalid.teams[0].end={x:500,z:500};
  assert.equal(restoreCrowdSurf(copy,invalid),false);
  assert.equal(runners(copy).length,0);
  assert.equal(restoreCrowdSurf(copy,JSON.parse(JSON.stringify(snapshot))),true,JSON.stringify(snapshot));
  assert.deepEqual(snapshotCrowdSurf(copy),snapshot);
  const raw=game.exportSave();
  const storage={getItem:()=>raw,setItem:()=>{}};
  const continued=new SimBarGame({storage,seed:42});
  continued.act('continue');
  assert.equal(continued.playing,true);
  assert.equal(surfState(continued).activeId,'surf');
  assert.deepEqual(snapshotCrowdSurf(continued),snapshot);
  if(owner===0){
    const old=JSON.parse(raw);
    delete old.native.surfPlan;
    const legacyStorage={getItem:()=>JSON.stringify(old),setItem:()=>{}};
    const legacy=new SimBarGame({storage:legacyStorage,seed:42});
    legacy.act('continue');
    assert.equal(surfState(legacy).activeId,'');
    assert.deepEqual(surfState(legacy).cooldowns,surfState(game).cooldowns);
    assert.equal(runners(legacy).length,0);
    assert.equal(legacy.actors.find(a=>a.id===snapshot.teams[0].ids[0]).y,0);
  }
  return continued;
}

const sparse=show(2,1);
const floor=sparse.actors.filter(actor=>sparse._festivalEligible(actor,'surf')&&actor.role==='guest');
assert.equal(canCrowdSurf(sparse,floor.slice(0,3)),false);

let restores=0, simultaneous=0;
for(const owner of [0,1,2])for(const seed of [1,3,6,8,11]){
  const game=show(owner,seed);
  game.act('festival',{id:'surf'});
  const state=surfState(game);
  assert.equal(state.activeId,'surf',`owner ${owner} seed ${seed}`);
  const tracks=new Map(game.actors.filter(a=>a.festivalLead).map(a=>[
    a.id,{origin:{x:a.x,z:a.z},height:0,travel:0,carriers:new Set()}
  ]));
  assert.ok(tracks.size);
  if(tracks.size===2)simultaneous++;
  let clone;
  for(let i=0;i<Math.ceil(state.duration/.05)+2;i++){
    game.tick(.05);
    record(game,tracks);
    if(!clone){
      const plan=snapshotCrowdSurf(game);
      if(plan?.teams.some(team=>team.phase==='carry1'&&team.progress>.2)){
        clone=assertRoundtrip(game,plan,owner);
        restores++;
      }
    }else if(surfState(clone).remaining>0){
      clone.tick(.05);
    }
  }
  assert.ok([...tracks.values()].some(t=>t.height>1.2&&t.travel>1.2&&t.carriers.size>=3),
    `local carrier handoff for owner ${owner} seed ${seed}: ${JSON.stringify([...tracks.values()])}`);
  assert.equal(runners(game).length,0);
  if(clone)assert.equal(runners(clone).length,0);
  for(const id of tracks.keys())assert.equal(game.actors.find(a=>a.id===id).y,0);
}
assert.equal(restores,15);
assert.ok(simultaneous>0);
console.log(`Crowd surf: 15 venue/seed cases, ${simultaneous} simultaneous-team layouts, ${restores} in-motion restore roundtrips.`);

