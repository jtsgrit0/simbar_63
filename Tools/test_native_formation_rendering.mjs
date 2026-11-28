import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWorld,pixelAudiencePose,pixelTrainArmAnchors,pixelFacing,pixelDirection} from './WebGLTemplate/FastGame/world.js';
import {authoredFrame,patronPools} from './WebGLTemplate/FastGame/patron-models.js';

const state={phase:'playing',owner:1,journey:{secondsLeft:150},paused:false};
const a={id:'formation-follower',slot:1,role:'guest',x:2,z:-1,y:0,action:'walk',visible:true,moving:true,
  facing:Math.PI/2,festivalFormation:'train',festivalPose:'reach',festivalContact:{x:2.7,z:-1},
  appearanceId:patronPools[1][0],patronArtVersion:2};
const pose=pixelAudiencePose(a,state,1);
assert.equal(pose.formation,'train');
assert.equal(pose.action,'walk');
assert.equal(pose.reach,a.festivalContact);
assert.equal(pixelFacing(a,'guest','walk',state),pixelDirection(1,0));
assert.equal(authoredFrame(a,pose,'walk','BR',true,4).clip,'walk');
assert.equal(pixelAudiencePose({...a,festivalPose:'idle'},state,1).action,'idle');
assert.equal(pixelAudiencePose({...a,role:'seated'},state,1).formation,undefined);
assert.equal(pixelAudiencePose(a,{...state,phase:'closing'},1).formation,undefined);
for(const name of ['slam','wall']){
  const actor={...a,festivalFormation:name,festivalPose:'slam',facing:-Math.PI/2};
  const p=pixelAudiencePose(actor,state,1);
  assert.equal(p.action,'slam');assert.equal(p.reach,null);
  assert.equal(authoredFrame(actor,p,'slam','FL',true,4).clip,'slam');
  assert.equal(pixelFacing(actor,'guest','slam',state),pixelDirection(-1,0));
}
const left={id:'left',x:1,z:0,festivalLead:true},right={id:'right',x:3,z:0,festivalLead:true};
const carrier={id:'carrier',role:'guest',x:2,z:0,festivalSupport:true,festivalCarryTargetId:'right',
  festivalAction:'surf',festivalRemaining:4,action:'support',moving:true};
assert.equal(pixelAudiencePose(carrier,state,1).action,'support');
assert.equal(pixelFacing(carrier,'guest','support',{...state,actors:[left,right,carrier]}),pixelDirection(1,0));
assert.equal(pixelAudiencePose({...carrier,action:'walk'},state,1).action,'walk');
const surfer={...carrier,festivalSupport:false,festivalLead:true,festivalLiftReady:true,action:'surf',y:1};
assert(authoredFrame(surfer,pixelAudiencePose(surfer,state,1),'surf','BR',true,4).horizontal);
assert.equal(pixelTrainArmAnchors({x:100,y:100},{x:300,y:300}).length,0);
const arms=pixelTrainArmAnchors({x:100,y:100},{x:115,y:105});
assert.equal(arms.length,2);
assert.notDeepEqual(arms[0].hand,arms[1].hand);

function ctxMock(){return new Proxy({draws:[],strokes:[],stroke(){this.strokes.push([this.lineWidth,this.strokeStyle]);},
  createLinearGradient(){return{addColorStop(){}};},drawImage(...a){this.draws.push(a);}},
  {get:(o,k)=>k in o?o[k]:(()=>{})});}
function canvas(){const ctx=ctxMock(),target={width:960,height:558,style:{},getContext:()=>ctx,getBoundingClientRect:()=>({width:960,height:558}),ctx};ctx.canvas=target;return target;}
globalThis.document={createElement:()=>canvas()};globalThis.ResizeObserver=class{observe(){} disconnect(){}};
const spriteMeta=JSON.parse(readFileSync(new URL('./WebGLTemplate/FastGame/art/sprites.json',import.meta.url)));
const atlases=Object.fromEntries(Object.entries(spriteMeta.atlases).map(([k,v])=>{
 const b=readFileSync(new URL('./WebGLTemplate/FastGame/art/'+v.file,import.meta.url));
 return [k,{width:b.readUInt32BE(16),height:b.readUInt32BE(20)}];
}));
const image={id:'whole',width:1024,height:384};
const scene=canvas();
const world=createWorld(scene,{assets:{venue:{width:960,height:558},spriteMeta,atlases,
 venueMeta:{projection:{origin:[400,290],xAxis:[24,8],zAxis:[-20,8],yAxis:[0,-40]},occluders:[]},
 patronArt:new Map([[a.appearanceId,{sheet:4,image,offsetX:0,offsetY:0}]])}});
world.render(0,{...state,actors:[a]});
assert(scene.ctx.draws.some(x=>x[0]===image&&x[1]<256&&x[2]<=64),'Train reaches while keeping full authored walking frames');
assert.equal(scene.ctx.strokes.filter(x=>x[1]==='#9c8679').length,2,'Render paints two distinct arm strokes');
world.render(100,{...state,actors:[{...a,festivalFormation:'wall',festivalPose:'slam'}]});
assert(scene.ctx.draws.some(x=>x[0]===image&&x[1]>=256&&x[1]<512&&x[2]===0),'Wall uses the full authored shoulder movement frame');
world.destroy();
console.log('PASS: formation walk/hold/impact art, two train contacts and local surf facing/lift.');

