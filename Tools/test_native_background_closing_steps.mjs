import assert from 'node:assert/strict';
import {SimBarGame} from './WebGLTemplate/FastGame/core.js';

const intervals={visible:[.05],watchdog:[.25],jitter:[.248,.251,.265,.249,.252,.256]};
let nights=0;
for(const owner of [0,1,2])for(const seed of [41,92,180])for(const [mode,ticks] of Object.entries(intervals)){
  const g=new SimBarGame({seed,storage:null});
  assert(g.act('owner',{index:owner}).success);
  assert(g.act('start').success);
  assert(g.act('launch',{showcaseLineup:['freewill'],showcaseSelection:{manual:true,names:{freewill:'Freewill'}}}).success);
  while(g.phase==='guide')g.act('guide');
  for(let i=0;g.phase!=='results'&&g.elapsed<300;i++){
    g.setViewServiceActive(g.playing);g.setViewClosingActive(g.closing);
    g.tick(ticks[i%ticks.length]);
  }
  assert.equal(g.phase,'results',JSON.stringify({owner,seed,mode,elapsed:g.elapsed}));
  assert.equal(g.journey.completedNights,1);
  assert.equal(g.journey.resultFloorBonus,70);
  assert.equal(g.journey.settledSession,g.journey.session);
  const cash=g.cash; g.tick(5);
  assert.equal(g.cash,cash);assert.equal(g.journey.completedNights,1);
  nights++;
}
console.log(nights+' visible, watchdog and jittered nights passed.');
