import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const shell=fs.readFileSync(new URL('../docs/mobile-landscape.html',import.meta.url),'utf8'),index=fs.readFileSync(new URL('../docs/index.html',import.meta.url),'utf8');
const script=shell.match(/<script>([\s\S]*?)<\/script>/)[1];
let id=0,reloads=0,appended=0,refit;
const events={},devents={},raf=new Map();
const frame={style:{},set src(v){reloads++;this.url=v}};
const display={dataset:{}},viewport={clientWidth:360,clientHeight:780,append(){appended++}};
const doc={getElementById:k=>k==='display'?display:viewport,createElement:()=>frame,addEventListener:(n,f)=>devents[n]=f,hidden:false};
const win={addEventListener:(n,f)=>events[n]=f,visualViewport:{addEventListener:(n,f)=>events.visualResize=f}};
const box={document:doc,window:win,ResizeObserver:class{constructor(f){refit=f}observe(){}},requestAnimationFrame:f=>{raf.set(++id,f);return id},cancelAnimationFrame:i=>raf.delete(i),URL,location:{href:'https://example.test/simbar/mobile-landscape.html?v=test',search:'?v=test',hash:''},history:{replaceState(){}}};
vm.runInNewContext(script,box);
const expected=(w,h,rotation)=>{assert.equal(frame.style.width,w+'px');assert.equal(frame.style.height,h+'px');assert.equal(display.dataset.rotated,String(rotation));assert.equal(reloads,1);assert.equal(appended,1)};
expected(780,360,true);
assert.equal(frame.style.transform,'translateX(360px) rotate(90deg)');
viewport.clientWidth=780;viewport.clientHeight=360;events.orientationchange();expected(780,360,false);
assert.equal(frame.style.transform,'none');
viewport.clientWidth=430;viewport.clientHeight=890;events.visualResize();expected(890,430,true);
viewport.clientWidth=890;viewport.clientHeight=430;events.focus();expected(890,430,false);
viewport.clientWidth=810;viewport.clientHeight=390;devents.visibilitychange();expected(810,390,false);
assert.equal(raf.size,1);[...raf.values()][0]();expected(810,390,false);
assert(index.includes('dataset.simbarMobileFrame'));
assert(index.includes('width:100%;height:100%;padding:0;'));
assert(/FastGame\/[0-9a-f]{16}\/boot\.js/.test(index));
console.log('PASS: portrait/landscape logical viewport, rotation, focus and visibility refit, one iframe with no reload, safe area owned only by outer shell, previous link runtime retained');
const entry=index.match(/<script>([\s\S]*?)<\/script>/)[1];
for(const frameEntry of [false,true]){
  const marker={};const page={};page.self=page;page.top=frameEntry?{}:page;
  if(frameEntry)page.frameElement={id:'simbar-landscape-frame'};
  let redirect=null;
  vm.runInNewContext(entry,{
    window:page,document:{documentElement:{dataset:marker}},URL,
    location:{protocol:'https:',href:'https://example.test/simbar/?v=old#save',search:'?v=old',hash:'#save',replace:u=>{redirect=u}}
  });
  if(frameEntry){assert.equal(marker.simbarMobileFrame,'true');assert.equal(redirect,null);}
  else {assert.equal(redirect.pathname,'/simbar/mobile-landscape.html');assert.equal(redirect.searchParams.get('_sb_display'),'3');assert.equal(redirect.searchParams.get('v'),'old');assert.equal(redirect.hash,'#save');assert.equal(page.simbarAnalyticsRedirecting,true);}
}
assert(shell.includes("game.searchParams.delete('_sb_display')"));
assert(shell.includes('@container (orientation:portrait)'));
assert(shell.includes('width:max(100cqw,100cqh)'));
assert(shell.includes('height:min(100cqw,100cqh)'));
const gameSource=fs.readFileSync(new URL('../Tools/WebGLTemplate/FastGame/game.js',import.meta.url),'utf8');
assert(!gameSource.includes('orientationMarkup'));
assert(gameSource.includes('orientationGate.hidden=true'));
console.log('PASS: every standalone hosted entry uses the landscape wrapper without UA checks; inner entry does not redirect, original query/hash are preserved, and the rotate prompt is removed.');
