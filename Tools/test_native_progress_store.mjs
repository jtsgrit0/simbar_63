import assert from 'node:assert/strict';
import {SimBarGame,SAVE_KEY} from './WebGLTemplate/FastGame/core.js';
import {openProgressStore,PROGRESS_KEY} from './WebGLTemplate/FastGame/progress-store.js';

const data=new Map();
let deny=false;
const storage={getItem:k=>data.get(k)??null,setItem(k,v){
  if(deny&&k===PROGRESS_KEY)throw new Error('test write denied');data.set(k,v);
}};
let queue=Promise.resolve();
const locks={request(_name,mode,fn){
  assert.equal(mode.mode,'exclusive');
  const task=queue.then(fn);queue=task.catch(()=>{});return task;
}};
const open=async()=>new SimBarGame({storage,seed:41,progressStore:await openProgressStore({storage,locks})});
const read=()=>JSON.parse(JSON.parse(storage.getItem(PROGRESS_KEY)).raw);
const before=new SimBarGame({storage,seed:41});
for(const [owner,money,xp,bestScore] of [[0,720,11,21],[1,810,12,22],[2,940,13,23]]){
  assert(before.act('owner',{index:owner}).success);
  before.state.money=money;before.journey.xp=xp;before.journey.bestScore=bestScore;
  assert(before.save());
}
before.act('language',{language:'en'});
const legacy=storage.getItem(SAVE_KEY);
const [fresh,stale]=await Promise.all([open(),open()]);
assert.equal(storage.getItem(SAVE_KEY),legacy);
assert.equal(fresh.language,'en');
assert.equal(fresh.owner,2);
assert.equal(fresh.cash,940);
assert.equal(fresh.journey.xp,13);
const payload=read();
assert.equal(payload.otherVenueSaves.freebird.money,720);
assert.equal(payload.otherVenueSaves.ff.money,810);
assert.equal(JSON.parse(payload.otherVenueSaves.ff.journeyJson).bestScore,22);

fresh.state.money+=23;stale.state.money+=52;
const outcomes=await Promise.all([fresh.save(),stale.save()]);
assert.deepEqual(outcomes,[true,false]);
assert.equal(read().money,963);
assert.equal(stale.saveIssue,'conflict');
assert.equal(JSON.parse(stale.exportSave()).money,992);
stale.act('language',{language:'ko'});
await stale.save({onlyDirty:true});
before.state.money=650;assert(before.save());
assert.equal(read().money,963);
assert.equal((await open()).cash,963);

fresh.state.money+=7;deny=true;
assert.equal(await fresh.save(),false);
assert.equal(fresh.saveIssue,'unavailable');
assert.equal(read().money,963);
deny=false;
assert.equal(await fresh.save(),true);
assert.equal(fresh.saveIssue,'');
assert.equal(read().money,970);

const unsupported=await openProgressStore({storage,locks:null});
assert.equal(unsupported.openingError,'unavailable');
assert.equal(JSON.parse(unsupported.raw).money,970);
assert.equal(await unsupported.write(legacy),'unavailable');
assert.equal(await new SimBarGame({storage:null,seed:41}).save(),false);

const keyAtEnd=storage.getItem(PROGRESS_KEY);
data.delete(PROGRESS_KEY);data.set(SAVE_KEY,legacy);deny=true;
const oldQuota=await open();assert.equal(oldQuota.cash,940);assert.equal(oldQuota.saveIssue,'unavailable');
deny=false;
oldQuota.state.money+=1;assert(await oldQuota.save());assert.equal(read().money,941);
data.set(PROGRESS_KEY,keyAtEnd);

console.log('Progress migration, three venue slots, stale writes, legacy writer, retry, and export passed.');
