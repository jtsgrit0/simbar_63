import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const bytes=await readFile(new URL('../guest-rules.js',import.meta.url));
const {VISIT_KEY,ROSTER,REGULAR_IDS,DRINKS,beginGuest,sanitizeGuest,moment,responseFor,queueDrink,serveDrink,meetGuest,readiness}=await import('data:text/javascript;base64,'+bytes.toString('base64'));

test('ten stable profiles; active visit cannot be replaced',()=>{
  const db=sanitizeGuest(null);
  assert.equal(new Set(ROSTER.map(x=>x[0])).size,10);
  assert.equal(VISIT_KEY,'SimBar.GuestVisit.v1');
  assert.equal(beginGuest(db,'fake'),false);
  assert.equal(beginGuest(db,'amina'),true);
  assert.equal(beginGuest(db,'maya'),false);
  assert.equal(sanitizeGuest(JSON.parse(JSON.stringify(db))).visit.avatar,'amina');
});

test('context varies by night and song; bar retains order and prior drink',()=>{
  const db=sanitizeGuest(null);beginGuest(db,'amina'); const v=db.visit;
  v.age=10;assert.equal(moment(v).busy,false);assert.equal(responseFor(db,'bar'),'welcome');
  v.age=45;assert.equal(moment(v).busy,true);assert.equal(responseFor(db,'bar'),'busy');
  assert.equal(queueDrink(v,'soda'),true);assert.equal(queueDrink(v,'highball'),false);
  assert.equal(v.cash,40000-DRINKS.soda.price);
  assert.equal(responseFor(db,'bar'),'waiting');assert.equal(serveDrink(v),null);
  v.age=v.order.due;assert.equal(serveDrink(v),'soda');assert.equal(responseFor(db,'bar'),'repeat');
  v.age=60;assert.equal(responseFor(db,'focused'),'songBreak');v.age=72;assert.equal(responseFor(db,'focused'),'listening');
});

test('guest memories use stable IDs and are isolated by chosen avatar',()=>{
  const db=sanitizeGuest(null);beginGuest(db,'amina');
  assert.ok(responseFor(db,'sociable')==='invite'||responseFor(db,'sociable')==='warmup');
  meetGuest(db,'sociable',true);meetGuest(db,'sociable');
  assert.equal(db.memories.amina.sociable.visits,1);
  assert.equal(db.memories.amina.sociable.darts,1);
  assert.equal(responseFor(db,'sociable'),'rematch');
  meetGuest(db,'shy');db.visit=null;
  beginGuest(db,'amina');assert.equal(responseFor(db,'shy'),'recognized');assert.equal(responseFor(db,'sociable'),'rematch');
  db.visit=null;beginGuest(db,'maya');assert.notEqual(responseFor(db,'sociable'),'rematch');
  assert.equal(REGULAR_IDS.length,3);
});

test('group actions require nearby people as well as time and momentum',()=>{
  const db=sanitizeGuest(null);beginGuest(db,'amina');
  const v=db.visit;assert.equal(readiness(v,'slam',0),true);
  assert.equal(readiness(v,'train',8),false);
  v.age=60;v.heat=32;
  assert.equal(readiness(v,'train',1),false);assert.equal(readiness(v,'train',2),true);
  assert.equal(readiness(v,'wall',3),true);
  assert.equal(readiness(v,'surf',10),false);
  v.age=85;v.heat=43;assert.equal(readiness(v,'surf',3),true);
});

test('invalid save data cannot turn into an owner save or invent a profile',()=>{
  const raw=JSON.parse('{"nights":3,"visit":{"avatar":"amina","night":2,"cash":-40,"age":999,"order":{"id":"__proto__","due":-10}},"memories":{"__proto__":{}}}');
  const db=sanitizeGuest(raw);assert.equal(db.visit.age,180);assert.equal(db.visit.cash,0);assert.equal(db.visit.order,null);
  assert.equal(Object.hasOwn(db.memories,'__proto__'),false);
  assert.equal(sanitizeGuest({visit:{avatar:'unknown'}}).visit,null);
});
