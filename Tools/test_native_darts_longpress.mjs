import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createDarts} from './WebGLTemplate/FastGame/darts.js';

let clock=0,serial=0,frames=new Map();
class FakeNode extends EventTarget{
  constructor(){super();this.nodes=new Map();this.attributes=new Map();this.classes=new Set();this.captures=new Set();this.style={setProperty:(k,v)=>this.style[k]=v,removeProperty:k=>delete this.style[k]};this.classList={toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k),remove:k=>this.classes.delete(k)};this.isConnected=true;}
  querySelector(k){if(!this.nodes.has(k))this.nodes.set(k,new FakeNode());return this.nodes.get(k);}
  querySelectorAll(){return [];}
  appendChild(n){this.child=n;}
  setAttribute(k,v){this.attributes.set(k,String(v));}
  getAttribute(k){return this.attributes.get(k);}
  replaceChildren(...n){this.children=n;}
  focus(){doc.activeElement=this;}
  remove(){this.isConnected=false;}
  setPointerCapture(id){this.captures.add(id);}
  hasPointerCapture(id){return this.captures.has(id);}
  releasePointerCapture(id){this.captures.delete(id);}
  getBoundingClientRect(){return {left:0,top:0,width:100,height:100};}
}
const win=new EventTarget();
Object.assign(win,{performance:{now:()=>clock},requestAnimationFrame:fn=>{const id=++serial;frames.set(id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id),setTimeout:()=>++serial,clearTimeout:()=>{},matchMedia:()=>({matches:false})});
const doc={defaultView:win,createElement:()=>new FakeNode(),createElementNS:()=>new FakeNode(),activeElement:null};
const host=new FakeNode();host.ownerDocument=doc;
const outside=new FakeNode();
function dispatch(node,type,extra={}){const e=new Event(type,{cancelable:true,bubbles:true});for(const [k,v] of Object.entries(extra))Object.defineProperty(e,k,{value:v});node.dispatchEvent(e);return e;}
function step(at){clock=at;const pending=[...frames];frames.clear();for(const [,f] of pending)f(at);}
const game=createDarts({host,language:'en'});assert(game.open({sessionKey:'test'}));
const layer=host.child,aim=layer.querySelector('.sb501-aim'),throwPad=layer.querySelector('.sb501-throw'),count=layer.querySelector('.sb501-count'),point=layer.querySelector('.sb501-release-point');
assert.equal(count.textContent,'Darts left 3');
assert(dispatch(aim,'touchstart').defaultPrevented);
assert(dispatch(aim,'pointerdown',{button:0,pointerId:1,clientX:50,clientY:50}).defaultPrevented);
dispatch(aim,'pointerup',{pointerId:1});
assert(dispatch(throwPad,'pointerdown',{button:0,pointerId:2}).defaultPrevented);
assert(dispatch(throwPad,'touchstart').defaultPrevented);
step(600);
const before=point.getAttribute('transform');
for(const type of ['contextmenu','selectstart','dragstart'])assert(dispatch(layer,type).defaultPrevented);
assert(dispatch(throwPad,'touchmove').defaultPrevented);
step(1200);
assert.notEqual(point.getAttribute('transform'),before,'hold animation must keep moving');
assert.equal(count.textContent,'Darts left 3');
dispatch(throwPad,'pointerup',{pointerId:2});step(1500);
assert.equal(count.textContent,'Darts left 2');
dispatch(throwPad,'pointerup',{pointerId:2});step(2000);
assert.equal(count.textContent,'Darts left 2','duplicate releases must not score');
dispatch(throwPad,'pointerdown',{button:0,pointerId:3});dispatch(throwPad,'pointercancel',{pointerId:3});step(2500);
assert.equal(count.textContent,'Darts left 2','cancelled touch must not score');
assert(!dispatch(outside,'contextmenu').defaultPrevented);
assert(!dispatch(outside,'touchstart').defaultPrevented);
game.destroy();
const css=fs.readFileSync(new URL('./WebGLTemplate/FastGame/darts.css',import.meta.url),'utf8');
assert(css.includes('-webkit-touch-callout:none'));
assert(css.includes('touch-action:none'));
console.log('PASS: long press blocks context menu, selection, drag and native touch gesture; aiming, moving release point, one release/one dart, cancellation and unrelated page controls remain intact');
