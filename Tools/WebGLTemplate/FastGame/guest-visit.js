import {createWorld} from './world.js';
import {createActionImpact} from './action-impact.js';
import {distance,walkable,setRoute,move} from './navigation.js';
import {Audience} from './audience.js';
import {Festival} from './festival.js';
import {planFormation,startFormation,tickFormation,cancelFormation} from './festival-formations.js';
import {planCrowdSurf,startCrowdSurf,tickCrowdSurf,clearCrowdSurf} from './festival-surf.js';
import {VISIT_KEY,NIGHT_SECONDS,REGULAR_IDS,ROSTER,GENDERS,ENTRY,DRINKS,SOLO,GROUP,sanitizeGuest,beginGuest,moment,queueDrink,serveDrink,meetGuest,responseFor,readiness} from './guest-rules.js';

const C={
  start:['\uac8c\uc784 \uc2dc\uc791','Start game'],back:['\ub4a4\ub85c','Back'],title:['\ud0c0\uc774\ud2c0\ub85c','Title'],
  role:['\uc624\ub298 \ubc24, \uc5b4\ub290 \ubb38\uc73c\ub85c \ub4e4\uc5b4\uac08\uae4c\uc694?','Which door will you take tonight?'],
  chalk1:['\uc624\ub298\uc758 \ub77c\uc778\uc5c5\uc740','TONIGHT\'S LINEUP.'],chalk2:['\ub0b4\uac00 \uc9c1\uc811 \uace0\ub978\ub2e4!','I BOOK IT!'],
  book:['\uae30\ud68d\uc2e4\uc5d0\uc11c \ubb34\ub300\uc5d0 \uc62c\ub9b4 \ubc34\ub4dc\ub97c \uace8\ub77c\uc694.','Choose who takes the stage in the booking room.'],
  owner:['\uc0ac\uc7a5\uc73c\ub85c \uc2dc\uc791','Start as owner'],guest:['\uc190\ub2d8\uc73c\ub85c \uc2dc\uc791','Start as guest'],
  wrist:['\uc785\uc7a5\uc6a9 \uc190\ubaa9\ubc34\ub4dc','ENTRY WRISTBAND'],pick:['\ub0b4 \uce90\ub9ad\ud130\ub97c \uace8\ub77c \uacf5\uc5f0\uc7a5\uc5d0 \ub4e4\uc5b4\uac00\uc694.','Choose your guest and enter the club.'],
  view:['\uac10\uc0c1 \ubaa8\ub4dc\ub294 \uacf5\uc5f0 \uc911\uc5d0 \uc804\ud658','Switch to viewing mode during a show'],
  choose:['\uc624\ub298 \ubc24, \ub204\uad6c\ub85c \ub4e4\uc5b4\uac08\uae4c\uc694?','Who will you be tonight?'],
  hold:['\uace0\ub978 \uce90\ub9ad\ud130\ub85c \uadf8\ub0a0 \uacf5\uc5f0 \ub05d\uae4c\uc9c0 \uc990\uae38 \uc218 \uc788\uc5b4\uc694.','Keep this guest for the whole show.'],
  empty:['\uce90\ub9ad\ud130\ub97c \uc120\ud0dd\ud558\uc138\uc694','Choose a guest'],enter:['\uc785\uc7a5','Enter'],previous:['\uc774\uc804','Previous'],next:['\ub2e4\uc74c','Next'],
  resume:['\uc190\ub2d8 \ubaa8\ub4dc \uc774\uc5b4\ud558\uae30','Resume guest visit'],
  management:['\uc0ac\uc7a5 \ubaa8\ub4dc \uc774\uc5b4\ud558\uae30','Return to owner mode'],me:['\ub098','Me'],
  order:['\uc8fc\ubb38','Order'],talk:['\ub300\ud654','Talk'],cheer:['\ud638\uc751','Cheer'],darts:['\ub2e4\ud2b8','Darts'],
  leave:['\ub098\uac00\uae30','Leave'],close:['\ub2eb\uae30','Close'],save:['\uc800\uc7a5\ud558\uace0 \ub098\uac00\uae30','Save and leave'],
  finish:['\uc624\ub298 \ubc24 \ub9c8\uce58\uae30','End this visit'],stage:['\ubb34\ub300','Stage'],quietWatch:['\uc870\uc6a9\ud788 \uacf5\uc5f0 \ubcf4\uae30','Watch quietly'],
  watching:['\uac10\uc0c1 \uc911','Viewing'],show:['\uacf5\uc5f0 \ud638\uc751','Crowd energy'],
  who:['\ub204\uad6c\uc5d0\uac8c \ub2e4\uac00\uac08\uae4c\uc694?','Who should you approach?'],
  go:['\ub2e4\uac00\uac00\ub294 \uc911','Walking over'],blocked:['\uae38\uc774 \ub9c9\ud614\uc5b4\uc694. \ub2e4\ub978 \uc704\uce58\ub85c \uc6c0\uc9c1\uc5ec \ubcf4\uc138\uc694.','The aisle is blocked. Try another spot.'],
  out:['\uc624\ub298 \uacf5\uc5f0\uc774 \ub05d\ub0ac\uc5b4\uc694. \ub2e4\uc74c \ubc24\uc5d0 \ub610 \ub9cc\ub098\uc694.','The show is over. See you next time.'],
  orderSent:['\uc8fc\ubb38\ud588\uc5b4\uc694. \uc900\ube44\ub418\uba74 \ubc14\ud150\ub354\uac00 \uc54c\ub824\uc918\uc694.','Order placed. The bartender will let you know when it is ready.'],
  orderNo:['\uc9c0\uae08\uc740 \uc8fc\ubb38\ud560 \uc218 \uc5c6\uc5b4\uc694.','You cannot place that order right now.'],
  groupNo:['\uc544\uc9c1 \uc8fc\ubcc0 \uad00\uac1d\uc774 \ub530\ub77c\uc624\uc9c0 \uc54a\uc544\uc694.','The people nearby are not joining in yet.'],
  groupSpace:['\uc8fc\ubcc0\uc5d0 \ud568\uaed8 \ud560 \uacf5\uac04\uc774 \ubd80\uc871\ud574\uc694.','There is not enough room for that action here.'],
  stageMove:['\ubb34\ub300 \uc55e\uc73c\ub85c','Go to the stage'],
  crowdHint:['\ubb34\ub300 \uc55e\uc5d0\uc11c \ud638\uc751\ud558\uba74 \uc8fc\ubcc0 \uad00\uac1d\ub3c4 \ud568\uaed8\ud574\uc694.','Cheer near the stage to get others involved.'],
  pickerHint:['\uacf5\uc5f0\uc7a5 \ubc14\ub2e5\uc744 \ub204\ub974\uba74 \uc6c0\uc9c1\uc5ec\uc694.','Tap the floor to walk.'],
  fileFail:['\ud654\uba74\uc744 \ubd88\ub7ec\uc624\uc9c0 \ubabb\ud588\uc5b4\uc694. \ub2e4\uc2dc \uc2dc\ub3c4\ud574 \uc8fc\uc138\uc694.','Could not load the room. Try again.'],
  turn:['\ud654\uba74\uc744 \uac00\ub85c\ub85c \ub3cc\ub824 \uc8fc\uc138\uc694.','Rotate your screen to landscape.'],
  conflict:['\ub2e4\ub978 \ud0ed\uc5d0\uc11c \uc190\ub2d8 \uc800\uc7a5\uc744 \ubcc0\uacbd\ud588\uc5b4\uc694. \ud0c0\uc774\ud2c0\ub85c \ub3cc\uc544\uac00 \ub2e4\uc2dc \uc5f4\uc5b4 \uc8fc\uc138\uc694.','Another tab changed this visit. Return to the title and reopen it.'],
  unavailable:['\uc190\ub2d8 \uc800\uc7a5\uc18c\ub97c \uc4f8 \uc218 \uc5c6\uc5b4\uc694. \uc0c8\ub85c\uace0\uce68\ud558\uba74 \uc9c4\ud589\uc774 \uc0ac\ub77c\uc838\uc694.','Guest saves are unavailable. Reloading will lose this visit.'],
  bar:['\ubc14\ud150\ub354','Bartender'],sociable:['\uc18c\uc5f0','Soyeon'],focused:['\ud0dc\uc624','Taeo'],shy:['\uc720\ub098','Yuna'],
  welcome:['\uc5b4\uc11c \uc640\uc694. \ubb34\uc5c7\uc73c\ub85c \ub4dc\ub9b4\uae4c\uc694?','Welcome in. What can I get you?'],
  busy:['\uc55e \uc8fc\ubb38\ub9cc \ub0b4\uace0 \uac08\uac8c\uc694. \uba3c\uc800 \uc8fc\ubb38 \ubc1b\uc544 \ub458\uac8c\uc694.','Let me finish the orders ahead of yours. I can take yours now.'],
  waiting:['\uc544\uae4c \uc8fc\ubb38 \ubc1b\uc558\uc5b4\uc694. \uc870\uae08\ub9cc \uae30\ub2e4\ub824 \uc8fc\uc138\uc694.','I have your order. Just another moment.'],
  repeat:['\uc544\uae4c \ub4dc\uc2e0 \uac78\ub85c\uc694?','Another of what you had earlier?'],
  listening:['\uc774 \uace1\ub9cc \ub9c8\uc800 \ub4e3\uace0 \uc598\uae30\ud560\uae4c\uc694?','Can we talk when this song ends?'],
  songBreak:['\ubc29\uae08 \ub9c8\uc9c0\ub9c9 \uae30\ud0c0 \uc18c\ub9ac \ub4e4\uc5c8\uc5b4\uc694?','Did you hear that guitar at the end?'],
  recognized:['\ub2e4\uc2dc \uc654\ub124\uc694. \uc624\ub298\ub3c4 \uc990\uac81\uac8c \ub180\uc544\uc694.','You came back! Have another good night.'],
  warmup:['\uc544\uc9c1 \uc5f4\uae30 \uc624\ub974\uae30 \uc804\uc774\ub124\uc694. \ub2e4\ud2b8 \ud55c \ud310?','It is still warming up. A game of darts?'],
  invite:['\ub2e4\ud2b8 \ud55c \ud310 \ud558\uc2e4\ub798\uc694?','Fancy a game of darts?'],
  shyInvite:['\uc2dc\uac04 \uad1c\ucc2e\uc73c\uba74 \uc800\uae30\uc11c \ub2e4\ud2b8 \ud560\uae4c\uc694?','If you have a moment, want to play darts over there?'],
  quiet:['\uc544, \uc548\ub155\ud558\uc138\uc694. \uc800\ub294 \uc77c\ub2e8 \uacf5\uc5f0 \uc880 \ub354 \ubcf4\ub824\uace0\uc694.','Oh, hi. I think I will watch a bit longer.'],
  rematch:['\uc800\ubc88\uc5d0 \uac19\uc774 \ub2e4\ud2b8 \ud588\uc8e0? \uc624\ub298\uc740 \uc81c\uac00 \uc774\uae38\uac78\uc694!','We played darts last time! I think I will win tonight.'],
  yes:['\uc88b\uc544\uc694','Let\'s play'],reply:['\uc88b\uc558\uc5b4\uc694','I loved it'],later:['\ub098\uc911\uc5d0\uc694','Maybe later'],
  dartWho:['501 \ub2e4\ud2b8\ub97c \ud560\uae4c\uc694?','Play a round of 501?']
};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ids=['bar',...REGULAR_IDS];
const actor=(id,role,x,z,extra={})=>({id,role,x,z,y:0,homeX:x,homeZ:z,targetX:x,targetZ:z,facing:0,visible:true,moving:false,action:'idle',_path:[],_pathAt:0,...extra});
const points={bar:{x:-6.9,z:-5.7},sociable:{x:-7.6,z:-8.1},focused:{x:3.85,z:-1.8},shy:{x:-3.2,z:-6.12},darts:{x:-8.78,z:-8.72},stage:{x:4.05,z:-3.05}};
const cssLink=(doc,file)=>{
  const u=new URL(file,import.meta.url).href;
  const had=[...doc.querySelectorAll('link[rel=stylesheet]')].find(x=>x.href===u);
  if(had?.sheet)return Promise.resolve();
  if(had)return new Promise((ok,bad)=>{had.addEventListener('load',ok,{once:true});had.addEventListener('error',bad,{once:true});});
  return new Promise((ok,bad)=>{const node=doc.createElement('link');node.rel='stylesheet';node.href=u;node.onload=ok;node.onerror=()=>{node.remove();bad(new Error(file));};doc.head.append(node);});
};
function seeded(str){
  let n=2166136261;
  for(const c of str)n=Math.imul(n^c.charCodeAt(0),16777619);
  return()=>{n=Math.imul(1664525,n)+1013904223|0;return(n>>>0)/4294967296;};
}
export async function mountGuestVisit({host,assets,asset,language,onLanguage,onManagement,hasOwnerSave,orientationBlocked}){
  const doc=host.ownerDocument,win=doc.defaultView;
  await cssLink(doc,'guest-visit.css');
  const section=doc.createElement('section');section.className='sb-visit';section.hidden=true;section.setAttribute('aria-label','SIMBAR');
  for(const [key,file] of [['room','venue.png'],['city','seoul.png'],['portraits','guest-visit/portraits.webp']])section.style.setProperty('--sb-'+key,'url("'+asset(file)+'")');
  host.append(section);
  const impact=createActionImpact(section);
  const t=k=>C[k]?.[language()==='en'?1:0]??k;
  const label=(o)=>language()==='en'?o.en:o.ko;
  const number=n=>new Intl.NumberFormat(language()==='en'?'en-US':'ko-KR').format(n);
  const avatar=()=>ROSTER.find(a=>a[0]===db.visit?.avatar);
  const who=()=>avatar()?.[language()==='en'?2:1]||'';
  const b=(action,text,kind='',attrs='')=>'<button type="button" class="'+esc(kind)+'" data-visit="'+esc(action)+'" '+attrs+'>'+esc(text)+'</button>';
  const p=(cls,content)=>'<p class="'+cls+'">'+esc(content)+'</p>';
  let db=sanitizeGuest(null),baseRaw=null,storageOK=true,collision=false;
  function load(){
    collision=false;storageOK=true;
    try{baseRaw=win.localStorage.getItem(VISIT_KEY);db=sanitizeGuest(JSON.parse(baseRaw));}
    catch{db=sanitizeGuest(null);storageOK=false;}
  }
  load();
  const persist=()=>{
    if(!storageOK||collision)return false;
    try{
      if(win.localStorage.getItem(VISIT_KEY)!==baseRaw){collision=true;return false;}
      const serialized=JSON.stringify(db);
      if(baseRaw!==serialized){win.localStorage.setItem(VISIT_KEY,serialized);baseRaw=serialized;}
      return true;
    }catch{storageOK=false;return false;}
  };
  const episodes=new Set();
  let screen='title',page=0,selection=null,raf=0,world=null,actorSheet=null,promise=null,generation=0,pointerStart=null,disposed=false,sessionOpen=false;
  let player,crew,scene,crowd,actors,positions={},targets=new Map(),destination=null,dialog=null,last=0,saveTime=0,announceUntil=0,viewing=false,group=null,actionUntil=0,cooldown=0,frontFocus=null;
  let roomUI,notice,dartHost,dartController,dartPromise,dartPartner=null,dartPlayed=false,rotate,stamp=0;
  const childUI=()=>[...host.children].filter(e=>e!==section);
  const setActive=active=>{
    section.hidden=!active;
    for(const e of childUI()){
      if(active){if(!e.inert){e.inert=true;e.dataset.guestInert='1';}}
      else if(e.dataset.guestInert==='1'){e.inert=false;delete e.dataset.guestInert;}
    }
  };
  const focus=(q='button:not([disabled])')=>section.querySelector(q)?.focus({preventScroll:true});
  const header=(label='SIMBAR  /  PET SOUNDS',buttons='')=>'<header><b>'+esc(label)+'</b><div>'+buttons+'</div></header>';
  const rootLayer=()=>{rotate=doc.createElement('div');rotate.className='sb-visit-rotate';rotate.textContent=t('turn');section.append(rotate);syncOrientation();};
  const syncOrientation=()=>{if(!rotate)return;const bad=!!orientationBlocked();rotate.hidden=!bad;if(bad)dartController?.cancelGesture?.();};
  function replace(html){
    section.querySelectorAll(':scope > :not(.simbar-action-impact)').forEach(n=>n.remove());
    section.insertAdjacentHTML('afterbegin',html);
    rootLayer();
  }
  function renderMenu(resetFocus=true){
    section.className='sb-visit is-menu';impact.clear();
    let markup='';
    if(screen==='title'){
      markup=header('SIMBAR  /  SEOUL AFTER DARK',b('language',language()==='en'?'\ud55c\uad6d\uc5b4':'ENGLISH'))+
        '<main class="sb-visit-title"><img alt="SIMBAR: Indie Live Club Tycoon" src="'+esc(asset('branding/simbar-title-logo.png'))+'">'+
        b('roles',t('start'),'sb-visit-gold')+(hasOwnerSave()?b('owner',t('management')):'')+
        (db.visit?b('resume',t('resume'),'sb-visit-mint'):'')+'</main><footer></footer>';
    }else if(screen==='roles'){
      markup=header()+'<main class="sb-visit-menu"><h1>'+esc(t('role'))+'</h1><div class="sb-visit-roles"><article><small>BACKSTAGE / STAFF ONLY</small><h2><span>'+
        esc(t('chalk1'))+'</span><span>'+esc(t('chalk2'))+'</span></h2>'+p('',t('book'))+b('owner',t('owner')+' >','sb-visit-gold')+
        '</article><article><small>'+esc(t('wrist'))+'</small><img alt="" src="'+esc(asset('guest-visit/wristband.webp'))+'">'+
        p('',t('pick'))+b(db.visit?'resume':'roster',t(db.visit?'resume':'guest')+' >','sb-visit-red')+
        '</article></div></main><footer>'+b('title',t('title'))+'<span>'+esc(t('view'))+'</span></footer>';
    }else if(screen==='roster'){
      const en=language()==='en',i=en?2:1,c=en?4:3;
      const list=ROSTER.slice(page*5,page*5+5).map((a,j)=>'<button type="button" data-visit="select:'+esc(a[0])+'" aria-pressed="'+(selection===a[0])+'"><span class="sb-visit-portrait" aria-hidden="true" style="background-position:'+((page*5+j)*100/9)+'% 50%"></span><b>'+
        esc(a[i])+'</b><small>'+esc(a[c]+' / '+GENDERS[a[5]][en?1:0])+'</small></button>').join('');
      const n=ROSTER.find(a=>a[0]===selection)?.[i];
      markup=header('PET SOUNDS  /  GUEST LIST',b('roles',t('back')))+'<main class="sb-visit-roster"><div><h1>'+esc(t('choose'))+'</h1><p>'+esc(t('hold'))+'</p></div><div class="sb-visit-roster-picker">'+list+'</div></main>'+
        '<footer class="sb-visit-nav">'+b('prev',t('previous'),'',page===0?'disabled':'')+'<strong>'+(page+1)+' / 2</strong>'+b('enter',n?n+' / '+t('enter'):t('empty'),'sb-visit-red',n?'':'disabled')+b('next',t('next'),'',page===1?'disabled':'')+'</footer>';
    }else markup=header()+'<main class="sb-visit-title">'+p('',t(screen==='end'?'out':screen==='error'?'fileFail':'go'))+'</main><footer>'+b(screen==='error'?'roles':'title',t('title'))+'</footer>';
    replace(markup);
    if(resetFocus)focus(screen==='title'?'[data-visit="roles"]':screen==='roles'?'[data-visit="owner"]':screen==='roster'?'.sb-visit-roster-picker button':'button');
  }
  function title(){
    if(disposed)return;
    clearRoom();
    load();
    setActive(true);screen='title';renderMenu();
  }
  function menu(name){
    screen=name;renderMenu();
  }
  function management(){
    clearRoom();setActive(false);onManagement?.();
  }
  function loadActorSheet(){
    if(actorSheet)return Promise.resolve(actorSheet);
    if(!promise)promise=(async()=>{const img=new Image();img.src=asset('guest-visit/actors.webp');await img.decode();actorSheet=img;return img;})().catch(e=>{promise=null;throw e;});
    return promise;
  }
  function createScene(img){
    episodes.clear();
    const v=db.visit,rng=seeded(v.night+':pet-guest');
    crew={
      bar:actor('guest-bar-person','bartender',-7.3,-.565,{facing:Math.PI}),
      sociable:actor('guest-regular-sociable','guest',points.sociable.x,points.sociable.z,{guestArtIndex:10,behavior:'sway'}),
      focused:actor('guest-regular-focused','guest',points.focused.x,points.focused.z,{guestArtIndex:11,behavior:'listen'}),
      shy:actor('guest-regular-shy','guest',points.shy.x,points.shy.z,{guestArtIndex:12,behavior:'listen'})
    };
    const start=walkable(v)?v:ENTRY;
    player=actor('guest-controlled-avatar','guest',start.x,start.z,{guestArtIndex:ROSTER.indexOf(avatar()),facing:Math.PI*.4});
    crowd=Audience.build({owner:2,attendance:22+(v.night%3)*3,showId:'private-visit',day:v.night,session:v.night,nameSeed:v.night,crowdSeed:v.night+45})
      .filter(a=>[player,...Object.values(crew),points.bar,points.stage].every(n=>distance(n,a)>.63))
      .map((a,i)=>({...a,id:'guest-ambient-'+i,behavior:i%4===0?'sway':'listen',willJoin:rng()*.65}));
    const band=[['singer',5.7,3.5,-Math.PI/2],['guitarist',3.8,4.25,-Math.PI*.38],['bassist',7.7,4.25,Math.PI*.38],['drummer',5.75,5.55,-Math.PI/2]].map(([id,x,z,facing])=>actor(id,'band',x,z,{facing,stageLevel:1,action:'perform'}));
    actors=[...band,...crowd,...Object.values(crew),player];
    positions={};
    scene={owner:2,playing:true,_walkable:p=>walkable(p),_random:rng,actors,orders:[],effects:[],elapsed:v.age,
      journey:{secondsLeft:NIGHT_SECONDS-v.age,afterShow:{started:false},festival:{activeId:null,remaining:0,serial:0,duration:0}}};
    const liveAssets={...assets,patronArt:new Map(),guestArt:Array.from({length:13},(_,i)=>({image:img,offsetX:0,offsetY:i*384,sheet:3}))};
    return liveAssets;
  }
  async function enter(fresh){
    if(!fresh&&!db.visit)return;
    if(fresh&&!selection)return;
    screen='loading';renderMenu();
    const token=++generation;
    try{
      const img=await loadActorSheet();
      if(token!==generation||screen!=='loading')return;
      if(fresh&&!beginGuest(db,selection)){menu('roles');return;}
      persist();
      screen='room';startRoom(img);
    }catch(err){if(token===generation){clearRoom();menu('error');console.warn('Guest visit could not start',err);}}
  }
  function startRoom(img){
    section.className='sb-visit is-room';dialog=null;destination=null;viewing=false;group=null;cooldown=0;actionUntil=0;
    const assets=createScene(img),canvas=doc.createElement('canvas');canvas.className='sb-visit-canvas';canvas.setAttribute('aria-label','Pet Sounds');
    replace(header('PET SOUNDS',b('watch',t('quietWatch'))+b('leave',t('leave')))+'<div class="sb-visit-targets"></div><footer><div class="sb-visit-chip"></div><div class="sb-visit-shortcuts">'+
      b('talk:bar',t('order'),'sb-visit-mint')+b('talk-list',t('talk'))+b('approach-darts',t('darts'))+b('cheer',t('cheer'),'sb-visit-red')+
      '</div></footer><div class="sb-visit-tray" role="region" aria-label="Pet Sounds" hidden></div><div class="sb-visit-note" role="status" hidden></div><div class="sb-visit-darts" hidden></div>');
    section.prepend(canvas);
    const markers=section.querySelector('.sb-visit-targets');
    markers.innerHTML='<span class="sb-visit-me">'+esc(t('me')+' / '+who())+'</span>'+ids.map(id=>'<button type="button" class="sb-visit-tag" aria-label="'+esc(t('talk')+' / '+t(id))+'" data-visit="talk:'+id+'"><b>...</b></button>').join('');
    targets=new Map(ids.map(id=>[id,markers.querySelector('[data-visit="talk:'+id+'"]')]));
    roomUI={markers,canvas,me:markers.firstElementChild,header:section.querySelector('header'),footer:section.querySelector('footer'),chip:section.querySelector('.sb-visit-chip'),tray:section.querySelector('.sb-visit-tray')};
    notice=section.querySelector('.sb-visit-note');dartHost=section.querySelector('.sb-visit-darts');
    world=createWorld(canvas,{assets,getState:state});
    world.resize();
    sessionOpen=true;last=0;saveTime=0;
    world.render(win.performance.now(),state());
    frame(win.performance.now());
    focus('[data-visit="talk-list"]');
    say(!storageOK?t('unavailable'):collision?t('conflict'):t('pickerHint'),3700);
  }
  function state(){
    const v=db.visit;
    return {...scene,phase:'playing',paused:!!dartController?.isOpen()||orientationBlocked(),performance:v.heat/100,showcaseBandId:'freewill',wallWaves:scene._festivalFormation?.wallWaves,guestVisit:true};
  }
  function say(msg,ms=2700){
    if(!notice)return;
    notice.textContent=msg;notice.hidden=false;announceUntil=win.performance.now()+ms;
  }
  function stopWalk(a=player){
    if(!a)return;
    a.targetX=a.x;a.targetZ=a.z;a._path=[];a._pathAt=0;a.moving=false;
    if(a.action==='walk')a.action='idle';
  }
  function aim(a,p){a.facing=Math.atan2(p.x-a.x,p.z-a.z);}
  function route(p,after=null){
    if(!sessionOpen||group||dartController?.isOpen()||orientationBlocked())return;
    closeDialog(false);
    if(after&&distance(player,p)<.26){land(after);return;}
    if(!walkable(p)||!setRoute(player,p,actors,false)){say(t('blocked'));return;}
    destination=after?{id:after,expires:db.visit.age+11}:null;player.action='walk';
    if(after)say(t('go'),1750);
  }
  function talk(id){
    if(!ids.includes(id)||!crew[id])return;
    const a=crew[id],origin=points[id];
    const nearby=[origin,...[.72,1.02,1.42].flatMap(r=>Array.from({length:12},(_,i)=>({x:origin.x+Math.cos(i*Math.PI/6)*r,z:origin.z+Math.sin(i*Math.PI/6)*r})))];
    if(id!=='bar'&&distance(player,a)<1.6||id==='bar'&&distance(player,origin)<1.2){land(id);return;}
    for(const p of nearby.sort((p,q)=>distance(player,p)-distance(player,q))){
      if(id!=='bar'&&(distance(a,p)<.64||distance(a,p)>1.8))continue;
      if(!walkable(p)||actors.some(a=>a!==player&&a.role!=='band'&&distance(a,p)<.42))continue;
      if(setRoute(player,p,actors,false)){
        closeDialog(false);destination={id,expires:db.visit.age+11};player.action='walk';say(t('go'),1750);return;
      }
    }
    say(t('blocked'));
  }
  function land(id){
    destination=null;stopWalk();
    if(id==='darts'||id.startsWith('darts:')){showDialog('darts',{partner:id.split(':')[1]});return;}
    const a=crew[id];if(!a)return;
    aim(player,a);aim(a,player);
    const reaction=responseFor(db,id);
    if(id!=='bar'){meetGuest(db,id);persist();}
    if(id==='bar')a.action=moment(db.visit).busy?'serve':'idle';
    showDialog('person',{id,reaction});
  }
  function closeDialog(refocus=true){
    if(!roomUI||!dialog)return;
    dialog=null;roomUI.tray.hidden=true;roomUI.tray.innerHTML='';
    if(refocus)(frontFocus?.isConnected?frontFocus:section.querySelector('[data-visit="talk-list"]'))?.focus({preventScroll:true});
  }
  function showDialog(mode,payload={}){
    if(!roomUI||orientationBlocked()||dartController?.isOpen())return;
    if(!dialog)frontFocus=doc.activeElement;
    dialog={mode,...payload};
    let heading='',body='',choices='';
    const close=b('close',t('close'));
    const v=db.visit;
    if(mode==='person'){
      const {id,reaction}=payload;heading=t(id);body=t(reaction);
      if(id==='bar'&&reaction!=='waiting'){
        choices=Object.entries(DRINKS).map(([key,d])=>b('drink:'+key,label(d)+' / '+number(d.price),'sb-visit-mint',v.cash<d.price?'disabled':'')).join('')+close;
      }else if(['warmup','invite','shyInvite','rematch'].includes(reaction))choices=b('yes-darts:'+id,t('yes'),'sb-visit-mint')+b('close',t('later'));
      else if(reaction==='songBreak'||reaction==='recognized')choices=b('reply',t('reply'),'sb-visit-mint')+close;
    }else if(mode==='talk'){
      heading=t('who');choices=ids.map(id=>b('talk:'+id,t(id))).join('')+close;
    }else if(mode==='darts'){
      heading=t('darts');body=t('dartWho');choices=b('open-darts:'+(payload.partner||'sociable'),t('yes'),'sb-visit-mint')+close;
    }else if(mode==='cheer'){
      heading=t('cheer');body=t('show')+' '+Math.round(v.heat)+'%';
      const near=nearby();
      if(distance(player,points.stage)>3.4)body+=' / '+t('crowdHint');
      const actions=Festival.actions.filter(a=>SOLO.includes(a.id)||Object.hasOwn(GROUP,a.id)&&readiness(v,a.id,near.length));
      choices=actions.map(a=>b('action:'+a.id,label(a),'',group||v.age<cooldown?'disabled':'')).join('')+(distance(player,points.stage)>3.4?b('stage',t('stageMove'),'sb-visit-mint'):'')+close;
    }else if(mode==='leave'){
      heading=t('leave');choices=b('save-leave',t('save'),'sb-visit-mint')+b('finish',t('finish'))+close;
    }
    roomUI.tray.innerHTML='<h2>'+esc(heading)+'</h2>'+p('',body)+'<div class="sb-visit-options">'+(choices||close)+'</div>';
    roomUI.tray.hidden=false;
    roomUI.tray.querySelector('button:not([disabled])')?.focus({preventScroll:true});
  }
  function nearby(){
    const m=moment(db.visit),energy=db.visit.heat;
    return crowd.filter(a=>a.role==='guest'&&a.visible&&distance(a,player)<4.8&&walkable(a)&&a.willJoin<.10+energy/80+(m.between?.06:0));
  }
  function cheer(id){
    const v=db.visit,def=Festival.actions.find(a=>a.id===id),neighbors=nearby();
    if(!def||group||v.age<cooldown||v.age>NIGHT_SECONDS-7)return;
    closeDialog();
    if(!readiness(v,id,neighbors.length)){say(t('groupNo'));return;}
    stopWalk();destination=null;
    const gst=scene.journey.festival;
    const duration=Math.min(def.duration||3,NIGHT_SECONDS-v.age);
    if(Object.hasOwn(GROUP,id)){
      const participants=[player,...neighbors];
      const form=id==='train'||id==='wall'?planFormation(scene,id,participants):null;
      const wave=id==='surf'?planCrowdSurf(scene,participants,player.id):null;
      if((id==='train'||id==='wall')&&!form||id==='surf'&&!wave.length){say(t('groupSpace'));return;}
      if(form&&!form.members.some(m=>m.id===player.id)){
        const m=[...form.members].sort((a,b)=>distance(player,a.goal)-distance(player,b.goal))[0];
        if(!m||distance(player,m.goal)>4.8){say(t('groupSpace'));return;}
        m.id=player.id;
      }
      gst.activeId=id;gst.duration=gst.remaining=duration;gst.serial++;
      group={id,until:v.age+duration,participants};
      if(form)startFormation(scene,form);
      if(wave)startCrowdSurf(scene,wave);
      if(!form&&!wave)for(const a of participants){a.festivalRemaining=duration;a.festivalDuration=duration;a.festivalAction=id;a.festivalSerial=gst.serial;}
      v.heat=Math.min(100,v.heat+8);
    }else{
      player.festivalRemaining=duration;player.festivalDuration=duration;player.festivalAction=id;
      player.action='idle';actionUntil=v.age+duration;v.heat=Math.min(100,v.heat+5+Math.min(3,neighbors.length));
    }
    cooldown=v.age+Math.max(2,duration*.78);
    impact.show(id,language());persist();
  }
  function endGroup(){
    if(!group)return;
    cancelFormation(scene);
    clearCrowdSurf(scene);
    for(const a of group.participants){
      for(const key of ['festivalAction','festivalRemaining','festivalDuration','festivalSerial','festivalLead','festivalSupport'])delete a[key];
      stopWalk(a);a.y=0;a.action='idle';
    }
    scene.journey.festival.activeId=null;group=null;
  }
  function openDarts(partner){
    if(!sessionOpen||dartController?.isOpen()||group)return;
    const stamp=++generation,visit=String(db.visit.night);
    closeDialog(false);dartPartner=REGULAR_IDS.includes(partner)?partner:'sociable';dartPlayed=false;
    const container=dartHost;
    if(!dartPromise)dartPromise=Promise.all([import('./darts.js'),cssLink(doc,'darts.css')]).then(([{createDarts}])=>{
      if(container!==dartHost||!sessionOpen)return null;
      return createDarts({host:container,language,silent:true,handSrc:asset('darts/petsounds-darts-hand.png'),releaseHandSrc:asset('darts/petsounds-darts-release.png'),
        onPlayerThrow:()=>{if(!dartPlayed){dartPlayed=true;meetGuest(db,dartPartner,true);persist();}},
        onClose:()=>{if(!sessionOpen)return;dartHost.hidden=true;roomUI.canvas.inert=false;roomUI.markers.inert=false;roomUI.header.inert=false;roomUI.footer.inert=false;focus('[data-visit="approach-darts"]');}});
    }).catch(err=>{dartPromise=null;throw err;});
    dartPromise.then(controller=>{
      if(!controller||!sessionOpen||stamp!==generation||orientationBlocked())return;
      dartController=controller;dartHost.hidden=false;roomUI.canvas.inert=true;roomUI.markers.inert=true;roomUI.header.inert=true;roomUI.footer.inert=true;
      controller.open({sessionKey:visit+':'+dartPartner});
    }).catch(()=>say(t('fileFail')));
  }
  function walkClick(e){
    if(viewing||dialog||group||e.target!==roomUI?.canvas)return;
    const box=roomUI.canvas.getBoundingClientRect();
    const goal=world.screenToWorld((e.clientX-box.left)*roomUI.canvas.clientWidth/box.width,(e.clientY-box.top)*roomUI.canvas.clientHeight/box.height);
    if(goal)route(goal);
  }
  function frame(now){
    if(!sessionOpen)return;
    raf=win.requestAnimationFrame(frame);
    syncOrientation();
    const dt=last?Math.min(.08,Math.max(0,(now-last)/1000)):0;last=now;
    const v=db.visit;
    if(!v||orientationBlocked()||doc.hidden)return;
    const darts=!!dartController?.isOpen();
    if(!darts&&!collision){
      v.age=Math.min(NIGHT_SECONDS,v.age+dt);scene.elapsed=v.age;scene.journey.secondsLeft=NIGHT_SECONDS-v.age;
      if(group){
        const gst=scene.journey.festival;
        gst.remaining=Math.max(0,group.until-v.age);
        if(gst.remaining===0)endGroup();
        else{
          for(const a of group.participants)if(a.festivalSerial===gst.serial)a.festivalRemaining=gst.remaining;
          if(group.id==='surf')tickCrowdSurf(scene,dt);
          else if(group.id==='train'||group.id==='wall')tickFormation(scene,dt);
        }
      }else if(player.action==='walk'){
        const won=move(player,dt,3.9,actors);
        if(won){
          const next=destination?.id;destination=null;stopWalk();
          if(next)land(next);
          else if(!episodes.has('sociable')&&distance(player,crew.sociable)<1.45){episodes.add('sociable');land('sociable');}
        }
        else if(destination?.expires<v.age||!destination&&player._pathAt>=player._path.length){destination=null;stopWalk();say(t('blocked'));}
      }
      if(actionUntil&&v.age>=actionUntil){delete player.festivalAction;delete player.festivalRemaining;actionUntil=0;}
      const m=moment(v);
      crew.focused.behavior=m.between?'idle':'listen';
      if(dialog?.id!=='bar')crew.bar.action=m.busy||v.order?'serve':'idle';
      for(let i=0;i<crowd.length;i++)if(!crowd[i].festivalAction)crowd[i].behavior=m.between?'idle':(i+m.song)%4===0?'sway':'listen';
      const served=serveDrink(v);
      if(served){persist();say(label(DRINKS[served])+' / '+(language()==='en'?'Ready':'\uc900\ube44\ub410\uc5b4\uc694.'));if(dialog?.id==='bar')showDialog('person',{id:'bar',reaction:'repeat'});}
      v.x=player.x;v.z=player.z;
      if(v.age>=NIGHT_SECONDS){finish();return;}
      if(v.age-saveTime>=5){saveTime=v.age;persist();if(collision)say(t('conflict'),9500);}
    }
    if(notice&&!notice.hidden&&now>=announceUntil)notice.hidden=true;
    if(darts)return;
    world.render(now,state());
    const placed=[];
    const at=(el,a,y,w=44)=>{
      const p=world.actorToScreen(a,y),x=Math.max(w/2+3,Math.min(section.clientWidth-w/2-3,p.x));
      const origin=Math.max(72,Math.min(section.clientHeight-49,p.y));
      const choices=[origin,origin-35,origin+35,origin-67];
      const top=choices.find(q=>q>=50&&q<section.clientHeight-28&&placed.every(o=>Math.abs(o.x-x)>=(w+o.w)/2+3||Math.abs(o.top-q)>=31))??origin;
      placed.push({x,top,w});el.style.left=x+'px';el.style.top=top+'px';
    };
    roomUI.markers.hidden=viewing;
    if(!viewing){
      at(roomUI.me,player,49,90);
      for(const id of ids)at(targets.get(id),crew[id],id==='bar'?39:45);
    }
    if(now-stamp>170){
      stamp=now;
      roomUI.chip.textContent=(viewing?t('watching'):who())+' / '+Math.ceil(NIGHT_SECONDS-v.age)+'s / '+number(v.cash)+' / '+t('show')+' '+Math.round(v.heat)+'%';
    }
  }
  function clearRoom(){
    generation++;if(!sessionOpen&&!world)return;
    sessionOpen=false;win.cancelAnimationFrame(raf);raf=0;
    endGroup();dartController?.destroy();dartController=null;dartPromise=null;
    world?.destroy();world=null;roomUI=null;notice=null;dartHost=null;impact.clear();
    dialog=null;player=null;crew=null;actors=null;destination=null;
  }
  function finish(){
    if(!collision){db.visit=null;persist();}
    clearRoom();menu('end');
  }
  function handle(action){
    const [cmd,id]=action.split(':');
    if(orientationBlocked())return;
    const menus=['title','roles','roster','owner','language','prev','next','select','enter','resume'];
    if(screen==='room'&&menus.includes(cmd)||screen!=='room'&&!menus.includes(cmd))return;
    if(cmd==='title'){title();return;}
    if(cmd==='roles'){menu('roles');return;}
    if(cmd==='roster'){page=0;selection=null;menu('roster');return;}
    if(cmd==='owner'){management();return;}
    if(cmd==='language'){onLanguage?.(language()==='en'?'ko':'en');renderMenu();return;}
    if(cmd==='prev'||cmd==='next'){
      if(screen!=='roster')return;
      page=cmd==='prev'?0:1;renderMenu();return;
    }
    if(cmd==='select'&&screen==='roster'){
      if(!ROSTER.some(a=>a[0]===id))return;
      selection=id;renderMenu(false);focus('[aria-pressed="true"]');return;
    }
    if(cmd==='enter'&&screen==='roster'){void enter(true);return;}
    if(cmd==='resume'){void enter(false);return;}
    if(!sessionOpen||dartController?.isOpen())return;
    if(collision&&!['leave','save-leave','close','finish'].includes(cmd)){say(t('conflict'));return;}
    if(cmd==='leave'){showDialog('leave');return;}
    if(cmd==='save-leave'){persist();title();return;}
    if(cmd==='finish'){finish();return;}
    if(cmd==='close'){closeDialog();return;}
    if(cmd==='watch'){
      viewing=!viewing;closeDialog(false);
      roomUI.header.querySelector('[data-visit="watch"]').textContent=t(viewing?'back':'quietWatch');
      roomUI.footer.querySelector('.sb-visit-shortcuts').hidden=viewing;
      return;
    }
    if(viewing)return;
    if(cmd==='talk'&&!group){talk(id);return;}
    if(cmd==='talk-list'){showDialog('talk');return;}
    if(cmd==='approach-darts'){route(points.darts,'darts');return;}
    if(cmd==='stage'){route(points.stage);return;}
    if(cmd==='cheer'){showDialog('cheer');return;}
    if(cmd==='action'){cheer(id);return;}
    if(cmd==='drink'&&dialog?.id==='bar'){
      if(queueDrink(db.visit,id)){persist();closeDialog();say(t('orderSent'));}else say(t('orderNo'));
      return;
    }
    if(cmd==='reply'){closeDialog();say(t('recognized'));return;}
    if(cmd==='yes-darts'&&dialog?.id===id){
      route(points.darts,'darts:'+id);return;
    }
    if(cmd==='open-darts'){void openDarts(id);return;}
  }
  const click=e=>{
    const button=e.target.closest('[data-visit]');
    if(button&&section.contains(button)&&!button.disabled){e.stopPropagation();handle(button.dataset.visit);}
    else if(screen==='room')walkClick(e);
  };
  const key=e=>{
    if(section.hidden||orientationBlocked())return;
    if(dartController?.isOpen()){if(!e.defaultPrevented&&e.key==='Escape')dartController.close();return;}
    if(e.key!=='Escape'||e.defaultPrevented)return;
    e.preventDefault();
    if(screen==='room'){if(dialog)closeDialog();else showDialog('leave');}
    else if(screen==='roster')menu('roles');else if(screen==='roles')title();
  };
  const startSwipe=e=>{if(screen==='roster'&&e.target.closest('.sb-visit-roster-picker'))pointerStart={x:e.clientX,y:e.clientY};};
  const endSwipe=e=>{
    if(screen==='roster'&&pointerStart&&Math.abs(e.clientX-pointerStart.x)>60&&Math.abs(e.clientY-pointerStart.y)<40){page=e.clientX<pointerStart.x?1:0;renderMenu();}
    pointerStart=null;
  };
  const onSave=()=>{if(sessionOpen)persist();};
  const observer=new ResizeObserver(syncOrientation);observer.observe(section);
  section.addEventListener('pointerdown',startSwipe);section.addEventListener('pointerup',endSwipe);section.addEventListener('click',click);
  doc.addEventListener('keydown',key);win.addEventListener('pagehide',onSave);doc.addEventListener('visibilitychange',onSave);
  return {get active(){return !section.hidden;},title,destroy(){
    if(disposed)return;disposed=true;onSave();clearRoom();setActive(false);
    doc.removeEventListener('keydown',key);win.removeEventListener('pagehide',onSave);doc.removeEventListener('visibilitychange',onSave);observer.disconnect();impact.destroy();section.remove();
  }};
}
