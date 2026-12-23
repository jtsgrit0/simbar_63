import assert from 'node:assert/strict';
import {DayDeskMusic} from './WebGLTemplate/FastGame/daydesk-music.js';

let gesture=false, rejectNext=false, instances=[], calls=[];
class MobileAudio {
  constructor(){this.paused=true;this.ended=false;this.error=null;this.currentTime=0;instances.push(this);}
  play(){
    calls.push({src:this.src,gesture,volume:this.volume});
    if(rejectNext){rejectNext=false;return Promise.reject(new Error('NotAllowedError'));}
    this.paused=false;return Promise.resolve();
  }
  pause(){this.paused=true;}
  load(){this.error=null;}
  removeAttribute(){this.src='';}
}
globalThis.Audio=MobileAudio;
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const act=(m,owner)=>{gesture=true;m.sync(owner,true);gesture=false;};
const m=new DayDeskMusic({useMedia:true});
m.sync(0);assert.equal(calls.length,0);
act(m,0);assert.equal(calls.length,1);assert.equal(calls[0].gesture,true);assert.match(calls[0].src,/mobile-jessy-alt-rock\.m4a$/);
await tick();assert.equal(m.media.loop,true);assert.equal(m.media.muted,false);assert.equal(m.media.paused,false);
for(let i=0;i<100;i++)m.sync(0);
assert.equal(calls.length,1);
m.media.currentTime=12.5;m.suspend();assert.equal(m.media.paused,true);assert.equal(m.media.currentTime,12.5);m.suspend();m.sync(0);await tick();assert.equal(m.media.currentTime,12.5);assert.equal(m.media.paused,false);assert.equal(calls.length,2);
m.stop();assert.equal(m.media.paused,true);assert.equal(m.media.currentTime,0);
m.sync(0);await tick();assert.equal(calls.length,3);
act(m,1);await tick();assert.equal(instances.length,1);assert.match(calls.at(-1).src,/mobile-edison-metal\.m4a$/);
act(m,2);await tick();assert.match(calls.at(-1).src,/mobile-jaiden-jazz\.m4a$/);
m.sync(-1);assert.equal(m.media.paused,true);
rejectNext=true;act(m,0);await tick();assert.equal(m.failed,true);
const rejectedCount=calls.length;
for(let i=0;i<20;i++)m.sync(0);
assert.equal(calls.length,rejectedCount);
act(m,0);await tick();assert.equal(m.failed,false);assert.equal(m.media.paused,false);
m.media.paused=true;
m.sync(0);assert.equal(calls.length,rejectedCount+1);
act(m,0);await tick();assert.equal(calls.length,rejectedCount+2);
m.destroy();assert.equal(m.media,null);assert.equal(instances[0].paused,true);
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{platform:'MacIntel',maxTouchPoints:5,userAgent:'Desktop Safari'}});
assert.equal(new DayDeskMusic().usesMedia,true);
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{platform:'Win32',maxTouchPoints:0,userAgent:'Desktop Chrome'}});
assert.equal(new DayDeskMusic().usesMedia,false);
let started=0,stopped=0;
class Context {
 constructor(){this.state='running';this.destination={};this.currentTime=0;}
 createGain(){return{gain:{setValueAtTime(){},linearRampToValueAtTime(){}},connect(){},disconnect(){}};}
 createBufferSource(){return{connect(){},disconnect(){},start(){started++},stop(){stopped++}};}
 decodeAudioData(){return Promise.resolve({});}
 close(){this.state='closed';return Promise.resolve();}
}
globalThis.AudioContext=Context;
globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)});
const d=new DayDeskMusic({useMedia:false});
d.sync(1);assert.equal(started,0);d.sync(1,true);await tick();
assert.equal(started,1);d.sync(1,true);assert.equal(started,1);d.sync(-1);assert.equal(stopped,1);d.destroy();
console.log('PASS: 3 owner paths, gesture start, repeated frame guard, rejection recovery, external/phase stop, same element reuse, tablet detection and desktop loop');
