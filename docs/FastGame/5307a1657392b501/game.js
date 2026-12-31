import {createGoldenBellVisual,goldenBellPaidCount} from './golden-bell-visual.js';
import {createFFObservation} from './ff-observation.js';
import {SimBarGame,catalog,Floor,POUR_START,POUR_SPEED,pourMarkerAt} from './core.js';
import {createWorld} from './world.js';
import {Challenges} from './floor.js';
import {MusicPlayer} from './music.js';
import {PlayStats} from './play-stats.js';
import {playStatsConfig} from './play-stats-config.js';
import {AlbumArtLoader} from './album-art.js';
import {OWNER_VENUES,ownerVenue,VENUE_PROPS} from './owner-venues.js';
import {PET_SOUNDS_MENU_GROUPS,venueOrderIconRects} from './petsounds-menu.js';
import {DayDeskMusic} from './daydesk-music.js';
import {petOrderManager} from './pet-order-manager.js';
import {Audience} from './audience.js';
import {Campaign} from './campaign.js';
import {Encore} from './desk-encore.js';
import {Festival} from './festival.js';
import {createActionImpact} from './action-impact.js';
import {createViewMode} from './view-mode.js';
import {createBackgroundLoop} from './background-loop.js';
import {patronPools} from './patron-models.js';
import {createShowcaseDesk,isAppleMobile,edisonConfetti,edisonBalloons} from './showcase-desk.js';
import {showcaseSet,showcaseBand,showcaseYoutubeUrl,youtubeVideoUrl,youtubeSearchUrl} from './showcase.js';
import {lineupVideoLinks} from './lineup-video-snapshot.js';
import {SHOWCASE_MUSIC} from './showcase-music.js';
import {createInlineVideo} from './inline-video.js';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=(v,sign=false)=>(sign&&v>0?'+':'')+'₩'+Math.round((+v||0)*1000).toLocaleString('ko-KR');
const clock=v=>{v=Math.max(0,Math.ceil(v||0));return Math.floor(v/60).toString().padStart(2,'0')+':'+(v%60).toString().padStart(2,'0');};
const percent=value=>Math.round(Math.max(0,Math.min(1,value||0))*1000)/10;
const hour=v=>{const h=Math.floor(v||0),m=Math.floor(((v||0)-h)*60);return(h%24).toString().padStart(2,'0')+':'+m.toString().padStart(2,'0');};
const button=(action,label,data={},attrs='')=>`<button type="button" data-action="${esc(action)}" data-payload="${esc(JSON.stringify(data))}" ${attrs}>${label}</button>`;
const link=(url,label)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
const loadImage=async src=>{const image=new Image();image.src=src;await image.decode();return image;};
const staffDescriptions=[['12초마다 가장 오래된 주문을 자동으로 서빙합니다.\n생맥주 설비를 업그레이드하면 더 빠르게 서빙합니다.','Automatically serves the oldest order every 12 seconds.\nDraught upgrades make service faster.'],['손님의 대기 시간이 18초 늘어납니다.\n여유 있는 대기 응대가 실제 서비스 평가에 반영됩니다.','Guests wait 18 seconds longer.\nExtra patience improves the actual waiting experience.'],['20초마다 팬이 1명 늘고 주문이 10% 더 자주 들어옵니다.','One fan every 20 seconds and 10% more frequent orders.']];
const upgradeDescriptions=[['레벨마다 음료 매출 +8%, 바 보조의 서빙 속도 +12%.','Each level: +8% drink revenue and 12% faster barback service.'],['레벨마다 팁 +10%, 실제 공연 참여 시 음향 품질 반영.','Each level: +10% tips and better sound during actual crowd participation.'],['레벨마다 손님 대기 +6초, 대기 주문 +1칸.','Each level: +6 seconds patience and one additional open tab.']];
const eventDescriptions=[['60초: 매출 +10%, 대기 시간 +8초.\n주문 6건: ₩300,000와 팬 12명. 재개최 대기 90초.','60 sec: +10% revenue, +8 sec patience.\nServe 6 orders: ₩300,000 and 12 fans. Cooldown 90 sec.'],['90초: 팁 +40%. 공연 호응은 관객 참여로 평가합니다.\n주문 9건: ₩650,000와 팬 25명. 재개최 대기 150초.','90 sec: +40% tips. Show response depends on actual audience participation.\nServe 9 orders: ₩650,000 and 25 fans. Cooldown 150 sec.'],['120초: 매출 +15%, 팁 +20%, 주문 빈도 증가.\n10초마다 팬 +2명. 주문 12건: ₩1,050,000와 팬 40명.','120 sec: +15% revenue, +20% tips, faster orders.\n+2 fans / 10 sec. Serve 12: ₩1,050,000 and 40 fans.']];
const guideKo=[['주문 확인하기','손님 주문이 화면 하단 카드로 표시됩니다.\n오른쪽 아래 메뉴 준비 버튼이나 M 키로 주문을 확인하세요.\nE 키나 주문 준비 버튼으로 가장 오래된 주문을 준비하세요.','주문 확인     >     주문 준비 / E     >     타이밍 확인\n\nE 키나 주문 준비 버튼으로 가장 오래된 손님의 주문을 준비하세요.'],['타이밍에 맞춰 서빙하기','주문 준비를 누르면 화면 하단 타이밍 바가 시작됩니다.\n음료 따르기와 푸드 플레이팅 모두 목표 구간에서 SPACE 키나 멈춤 버튼을 누르세요.\n정확하게 서빙하면 팁과 콤보를 얻습니다.','주문 준비     >     표시 확인     >     SPACE / 멈춤\n\n잘 서빙하면 손님이 만족하고, 완벽하게 서빙하면 콤보가 이어집니다.'],['멋진 밤 만들기','영업이 끝나기 전에 오늘의 목표 세 가지를 달성하세요.\n직원 고용, 매장 업그레이드, 이벤트 예약으로 보너스를 얻을 수 있습니다.\n관리 메뉴에서는 시간이 멈춥니다. 별과 경험치를 모아 다음 날에도 영업하세요.','손님 응대     +     목표 달성     +     매장 성장\n\n보유 현금, 고용한 직원, 시설 업그레이드는 다음 날에도 유지됩니다.']];
const guideEn=[['READ THE ORDER','Guest orders appear in a card at the bottom of the screen.\nUse MENU at the bottom right, or press M.\nPress E / PREPARE ORDER to prepare the oldest order.','CHECK THE ORDER     >     PREPARE ORDER / E     >     WATCH THE TIMING\n\nUse E / PREPARE ORDER to prepare the oldest guest’s requested item.'],['TIME YOUR SERVICE','Press PREPARE ORDER to start the timing bar at the bottom of the screen.\nPress SPACE or STOP at the target.\nAccurate service earns tips and builds your combo.','PREPARE ORDER     >     WATCH THE MARKER     >     SPACE / STOP\n\nGood service keeps the crowd happy. Perfect service keeps the combo alive.'],['MAKE IT A GREAT NIGHT','Complete tonight’s three goals before last call.\nHire staff, upgrade the venue and book events.\nEarn stars and XP, then open the next night.','SERVE YOUR GUESTS     +     HIT YOUR GOALS     +     GROW YOUR VENUE\n\nYour cash, hired staff and facility upgrades carry into the next night.']];

const petGuide=[[["\uc8fc\ubb38 \ud655\uc778\ud558\uae30", "\uc624\ub978\ucabd \uc544\ub798 \uba54\ub274 \uc900\ube44 \ubc84\ud2bc\uc774\ub098 M \ud0a4\ub85c \uc8fc\ubb38\uc744 \uc5f4\uc5b4\uc694. \ud558\ub2e8 \uba54\ub274 \uc138 \uac00\uc9c0 \uc911 \uc190\ub2d8\uc774 \uc8fc\ubb38\ud55c \uac83\uc744 \uace8\ub77c\uc694.", "\uc8fc\ubb38 \uc5f4\uae30 > \uba54\ub274 \uc120\ud0dd\n\nPC\uc5d0\uc11c\ub294 1\u00b72\u00b73 \ud0a4\ub85c\ub3c4 \uace0\ub97c \uc218 \uc788\uc5b4\uc694."], ["\ud55c \ubc88\uc5d0 \uc11c\ube59\ud558\uae30", "\ub9de\ub294 \uba54\ub274\ub97c \ub204\ub974\uba74 \ubc14\ub85c \uc11c\ube59\ub3fc\uc694. \uc9c0\ud3d0\uc640 \ub9e4\ucd9c\uc740 \uc0c1\ub2e8 \ub0a0\uc9dc\u00b7\uc790\uae08 \uc904\uc5d0 \ud45c\uc2dc\ub3fc\uc694.", "\uba54\ub274 \uc120\ud0dd > \uc11c\ube59 \uc644\ub8cc\n\n\ub465\uadfc X\ub97c \ub204\ub974\uba74 \uc8fc\ubb38\uc744 \ucc98\ub9ac\ud558\uc9c0 \uc54a\uace0 \ub2eb\uc544\uc694."]], [["READ THE ORDER", "Open MENU at the bottom right or press M. Choose the requested item from the three options.", "OPEN ORDERS > PICK AN ITEM\n\nOn PC, you can use keys 1, 2 and 3."], ["SERVE IN ONE TAP", "Choose the correct item to serve it immediately. Bills fly to the cash total on the date bar.", "PICK AN ITEM > SERVE\n\nUse the round X to close without serving."]]];


/* Reuse the exact approved birthday accessory and fit it to the lobby portrait. */
function lobbyEdisonBirthday(asset,age){
  const source=esc(asset('office/edison-birthday-overlay.png'));
  const clip='M278 91 L279 78 L287 66 L290 59 L299 56 L313 57 L323 55 L325 46 L329 42 L336 39 L342 30 L342 26 L346 16 L349 22 L350 28 L349 37 L354 37 L361 41 L366 46 L366 56 L371 58 L375 54 L386 52 L394 52 L403 57 L406 64 L405 70 L411 75 L412 81 L405 78 L400 74 L395 75 L385 72 L374 69 L368 65 L357 68 L329 66 L324 68 L315 72 L306 75 L297 80 L291 78 L285 84 Z';
  const band='<svg class="lobby-edison-headband" viewBox="0 0 400 350" aria-hidden="true" focusable="false"><defs><clipPath id="lobby-edison-band-clip"><path d="'+clip+'"/></clipPath></defs><g transform="translate(272 50) rotate(8) scale(1.35) translate(-346 -45)" clip-path="url(#lobby-edison-band-clip)"><image href="'+source+'" x="0" y="0" width="640" height="360"/></g></svg>';
  const burst=age<5.7?'<div class="lobby-edison-confetti" style="--lobby-birthday-age:'+age.toFixed(3)+'s" aria-hidden="true">'+edisonConfetti()+'</div>':'';
  return band+burst+edisonBalloons('lobby',age);
}

/** Full native player; every visible action delegates to the shared game rules. */
export async function startGame({root,assetsBase='./FastGame/art/',resolveArtUrl=(name,base)=>new URL(name,base),assets:predecoded={},progressStore=null}={}){
  root=root||document.getElementById('game-stage')||document.getElementById('game-shell');
  if(!root)throw new Error('Game stage is missing.');
  if(!document.querySelector('link[data-fast-game-style]'))await new Promise((resolve,reject)=>{const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./style.css',import.meta.url).href;css.dataset.fastGameStyle='';css.onload=resolve;css.onerror=reject;document.head.append(css);});
  const base=new URL(assetsBase,document.baseURI),asset=name=>resolveArtUrl(name,base).href;
  const [female,ff,pet,seoul,venue]=await Promise.all([['female','owner-female.png'],['ff','owner-ff.png'],['pet','owner-pet.png'],['seoul','seoul.png'],['venue','venue.png']].map(([key,file])=>predecoded[key]||predecoded[file]||loadImage(asset(file))));
  const loadMetadata=async file=>{const response=await fetch(asset(file));if(!response.ok)throw new Error('Could not load '+file);return response.json();};
  const [spriteMeta,venueMeta,ffVenueMeta,freebirdVenueMeta,bandModels,festivalModels]=await Promise.all([predecoded.spriteMeta||loadMetadata('sprites.json'),predecoded.venueMeta||loadMetadata('venue.json'),predecoded.venueMetas?.ff||loadMetadata('venue-ff.json'),predecoded.venueMetas?.freebird||loadMetadata('venue-freebird.json'),predecoded.bandModels||loadMetadata('band-models.json'),predecoded.festivalModels||loadMetadata('festival-models.json')]);
  const atlases=predecoded.atlases||Object.fromEntries(await Promise.all(Object.entries(spriteMeta.atlases||{animation:{file:'sprites.png'}}).map(async([key,definition])=>[key,definition.file==='sprites.png'&&predecoded.sprites?predecoded.sprites:await loadImage(asset(definition.file))])));
  const venues=predecoded.venues||Object.fromEntries(await Promise.all(OWNER_VENUES.slice(0,2).map(async entry=>[entry.key,await loadImage(asset(entry.file))])));
  const backdrops=Object.fromEntries(await Promise.all(OWNER_VENUES.slice(0,2).map(async entry=>[entry.key,predecoded.backdrops?.[entry.key]||await loadImage(asset(entry.background))])));
  const propImages=predecoded.propImages||Object.fromEntries(await Promise.all(Object.entries(VENUE_PROPS).map(async([key,file])=>[key,await loadImage(asset(file))])));
  const bandAtlases=predecoded.bandAtlases||Object.fromEntries(await Promise.all(bandModels.bands.map(async band=>[band.id,await loadImage(asset(band.file))])));
  const festivalAtlases=predecoded.festivalAtlases||Object.fromEntries(await Promise.all(Object.entries(festivalModels.atlases).map(async([key,definition])=>[key,await loadImage(asset(definition.file))])));
  const petHallManager=await loadImage(asset('manager/pet-hall-manager.png'));
  const [inspectors,inspectionModels,venueFeatures,venueFeatureModels]=await Promise.all([predecoded.inspectors||loadImage(asset('inspectors.png')),predecoded.inspectionModels||loadMetadata('inspection-models.json'),predecoded.venueFeatures||loadImage(asset('venue-features.png')),predecoded.venueFeatureModels||loadMetadata('venue-features.json')]);
  // The lobby has no authored patrons. Fetch only the chosen venue's crowd
  // in the background; the existing atlas covers a cold resume meanwhile.
  const patronArt=new Map(),patronPages=new Map(),patronOwners=new Map();
  let patronCatalog;
  const getPatronCatalog=()=>patronCatalog??=(loadMetadata('audience/whole-models.json').catch(error=>{
    patronCatalog=undefined;throw error;
  }));
  const remotePatronAttempts=new Map();
  const remotePatronPage=(file,pins)=>{
    if(!pins||!Object.prototype.hasOwnProperty.call(pins,file))return null;
    const pin=pins[file];
    if(!/^whole-patrons-\d{1,3}\.webp$/.test(file)||!pin||
       !/^[a-f0-9]{40}$/.test(pin.commit)||!/^[a-f0-9]{64}$/.test(pin.sha256)||
       !Number.isInteger(pin.bytes)||pin.bytes<20||pin.bytes>900000)return null;
    return {...pin,url:'https://raw.githubusercontent.com/jtsgrit0/simbar_63/'+pin.commit+'/Tools/WebGLTemplate/FastGame/art/audience/'+file};
  };
  async function loadRemotePatronPage(pin){
    const controller=new AbortController();
    const attempts=remotePatronAttempts.get(pin.url)||0;
    const limit=[4500,12000,25000][Math.min(2,attempts)];
    const timer=setTimeout(()=>controller.abort(),limit);
    try{
      const response=await fetch(pin.url,{signal:controller.signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
      if(!response.ok)throw new Error('Remote atlas request failed.');
      const bytes=await response.arrayBuffer();
      if(bytes.byteLength!==pin.bytes)throw new Error('Remote atlas size mismatch.');
      const digest=await crypto.subtle.digest('SHA-256',bytes);
      const hex=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
      if(hex!==pin.sha256)throw new Error('Remote atlas digest mismatch.');
      const objectURL=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));
      try{
        const image=await loadImage(objectURL);
        remotePatronAttempts.delete(pin.url);
        return image;
      }finally{URL.revokeObjectURL(objectURL);}
    }catch(error){
      if(controller.signal.aborted)remotePatronAttempts.set(pin.url,Math.min(2,attempts+1));
      throw error;
    }finally{clearTimeout(timer);}
  }
  const getPatronPage=(file,pin)=>{
    if(!patronPages.has(file))patronPages.set(file,(pin?loadRemotePatronPage(pin):loadImage(asset('audience/'+file))).catch(error=>{
      patronPages.delete(file);throw error;
    }));
    return patronPages.get(file);
  };
  function warmPatrons(owner){
    if((patronOwners.get(owner)||0)>performance.now()||!patronPools[owner])return;
    patronOwners.set(owner,Infinity);
    getPatronCatalog().then(async({pages,entries,remotePages})=>{
      const selected=new Set(patronPools[owner]),groups=new Map();
      for(const {id,page,...entry} of entries){
        if(!selected.has(id)||patronArt.has(id))continue;
        const file=pages[page];
        if(!groups.has(file))groups.set(file,[]);
        groups.get(file).push([id,entry]);
      }
      const local=[],remote=[];
      for(const [file,models] of groups){
        const pin=remotePatronPage(file,remotePages);
        (pin?remote:local).push([file,models,pin]);
      }
      let failed=false;
      const drain=async(pending,limit)=>{
        let cursor=0;
        const nextPage=async()=>{
          while(cursor<pending.length){
            const [file,models,pin]=pending[cursor++];
            try{
              const image=await getPatronPage(file,pin);
              await new Promise(resolve=>setTimeout(resolve,0));
              for(const [id,entry] of models)patronArt.set(id,{...entry,image});
            }catch{failed=true;}
          }
        };
        await Promise.all(Array.from({length:Math.min(limit,pending.length)},nextPage));
      };
      await Promise.all([drain(local,remote.length?1:3),drain(remote,2)]);
      if(failed)throw new Error('A patron atlas could not be loaded.');
      performance.mark('simbar-patrons-owner-'+owner+'-ready');
    }).catch(()=>patronOwners.set(owner,performance.now()+10000));
  }
  const assets={patronArt,petHallManager,albumCovers:{},female,ff,pet,seoul,venue,venues,backdrops,propImages,bandModels,bandAtlases,festivalModels,festivalAtlases,inspectors,inspectionModels,venueFeatures,venueFeatureModels,venueMetas:{...predecoded.venueMetas,ff:ffVenueMeta,freebird:freebirdVenueMeta},sprites:predecoded.sprites||atlases.animation,atlases,spriteMeta,venueMeta};
  await document.fonts.load('16px SimBarUI');
  const g=new SimBarGame({progressStore});
  const warmRelevantPatrons=()=>{
    if(g.phase==='planning'||g.phase==='guide'||g.playing||g.closing||g.phase==='lobby'&&g.journey.inProgress)warmPatrons(g.owner);
  };
  const directVenue=()=>g.owner===0||g.owner===1||g.owner===2;
  const host=document.createElement('div');host.className='fast-game';host.setAttribute('aria-label','SimBar');
  const oldCanvas=root.querySelector('#unity-canvas');if(oldCanvas)oldCanvas.remove();
  host.innerHTML='<canvas id="unity-canvas" tabindex="0" aria-label="SimBar pixel venue"></canvas><div class="venue-ui"></div><div class="reference-ui"></div><div class="css-layer"></div><section class="orientation-gate" role="dialog" aria-modal="true" aria-labelledby="orientation-title" hidden></section>';
  root.append(host);
  const actionImpact=createActionImpact(host);
  const petCashLayer=document.createElement('div');
  petCashLayer.className='pet-cash-effects';
  petCashLayer.setAttribute('aria-hidden','true');
  host.append(petCashLayer);
  const petOrderAnnouncement=document.createElement('span');
  petOrderAnnouncement.className='pet-order-sr';
  petOrderAnnouncement.setAttribute('role','status');
  host.append(petOrderAnnouncement);
  let petCashSales=0,petCashJourney=null,petCashSession=-1,petCorrection=null;
  function resetPetCashSession(){
    if(petCashJourney===g.journey&&petCashSession===g.journey.session)return;
    petCashJourney=g.journey;petCashSession=g.journey.session;petCashSales=0;
    petCashLayer.replaceChildren();
  }
  function petCashStack(){
    resetPetCashSession();
    const notes=Math.min(petCashSales*4,20);
    return '<span class="pet-cash-vault" aria-hidden="true">'+Array.from({length:4},(_,pile)=>'<span class="pet-cash-pile">'+Array.from({length:Math.max(0,Math.ceil((notes-pile)/4))},(_,tier)=>'<i class="pet-cash-note" style="--tier:'+tier+'"></i>').join('')+'</span>').join('')+'</span>';
  }
  function petCashLanding(layer,box,to){
    layer.querySelector('.pet-cash-landing')?.remove();
    const burst=document.createElement('span');
    burst.className='pet-cash-landing';
    burst.style.left=(to.left+to.width/2-box.left)+'px';
    burst.style.top=(to.top+to.height/2-box.top)+'px';
    [[-18,4],[-13,-12],[0,-16],[14,-10],[18,3]].forEach(([dx,dy],index)=>{
      const dot=document.createElement('i');
      dot.style.setProperty('--px',dx+'px');
      dot.style.setProperty('--py',dy+'px');
      dot.style.setProperty('--size',index===2?'7px':'5px');
      burst.append(dot);
    });
    burst.addEventListener('animationend',()=>burst.remove(),{once:true});
    setTimeout(()=>burst.remove(),1450);
    layer.append(burst);
  }
  function petCashFlight(source,destination=null,loss=false){
    if(!source||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const to=destination||host.querySelector('.pet-cash-vault')?.getBoundingClientRect();
    if(!to)return;
    const box=host.getBoundingClientRect();
    if(!loss)petCashLanding(petCashLayer,box,to);
    const current=[...petCashLayer.querySelectorAll('.pet-cash-fly')];
    while(current.length>10)current.shift().remove();
    for(let i=0;i<(loss?6:10);i++){
      const note=document.createElement('i');
      note.className=loss?'pet-cash-fly pet-cash-debit':'pet-cash-fly';
      note.style.left=(source.left+source.width/2-box.left)+'px';
      note.style.top=(source.top+source.height/2-box.top)+'px';
      note.style.setProperty('--arc',((i*19)%89-44)+'px');
      note.style.setProperty('--spin',((i*31)%97-48)+'deg');
      note.style.setProperty('--dx',(to.left+to.width/2-source.left-source.width/2+(i%4-1.5)*7)+'px');
      note.style.setProperty('--dy',(to.top+to.height/2-source.top-source.height/2)+'px');
      note.style.animationDelay=i*24+'ms';
      note.addEventListener('animationend',()=>note.remove(),{once:true});
      setTimeout(()=>note.remove(),1500);
      petCashLayer.append(note);
    }
  }

  function showPetWaste(item,loss){
    resetPetCashSession();
    const dish=g.menuEntry(item),vault=host.querySelector('.pet-cash-vault')?.getBoundingClientRect();
    if(!dish||!vault)return;
    const bounds=host.getBoundingClientRect();
    const point=world.worldToScreen(-5.2,-2.7,1.15);
    for(const node of petCashLayer.querySelectorAll('.pet-waste-tray,.pet-waste-loss'))node.remove();
    const tray=document.createElement('div');
    tray.className='pet-waste-tray';
    tray.style.left=Math.max(66,Math.min(bounds.width-66,point.x))+'px';
    tray.style.top=Math.max(72,Math.min(bounds.height-110,point.y))+'px';
    tray.innerHTML='<span class="pet-waste-plate"><svg aria-hidden="true" viewBox="0 0 24 24">'+pourIconShapes[pourIconKind(dish)]+'</svg></span><span class="pet-waste-dish"><small>'+t('MADE BY MISTAKE',"\uc798\ubabb \ub9cc\ub4e0 \uba54\ub274")+'</small><b>'+esc(name(dish))+'</b></span>';
    petCashLayer.append(tray);
    if(loss>0){
      const debit=document.createElement('div');
      debit.className='pet-waste-loss';
      debit.textContent='\u2212'+money(loss);
      debit.style.left=Math.max(44,Math.min(bounds.width-44,vault.left+vault.width/2-bounds.left))+'px';
      debit.style.top=(vault.bottom-bounds.top+8)+'px';
      petCashLayer.append(debit);
      petCashFlight(vault,tray.querySelector('.pet-waste-plate').getBoundingClientRect(),true);
      setTimeout(()=>debit.remove(),2100);
    }
    setTimeout(()=>tray.remove(),2300);
  }
  const canvas=host.querySelector('canvas'),hudRoot=host.querySelector('.venue-ui'),ref=host.querySelector('.reference-ui'),css=host.querySelector('.css-layer');
  const ui={menu:null,opPage:0,mode:g.journey.challenge,floorOpen:false,wasPaused:false,liveTab:'festival',questsOpen:false,pendingService:false,petMenuOpen:false,petMenuGroup:'main'};
  const viewMode=createViewMode({host,hudRoot,cssRoot:css});
  let viewReturnTab=null;
  const consoleScroll={festival:0,music:0};
  const trackMarqueeStarts=new Map();
  const announcedOrders=new WeakSet(),orientationGate=host.querySelector('.orientation-gate');
  const t=(en,ko)=>g.language==='en'?en:ko;
  const name=o=>o?g.language==='en'?(o.en||o.nameEnglish||o.name):(o.ko||o.name):'';
  const emptyShowcase=Object.freeze([]);
  const showcaseLineup=()=>['guide','playing','closing','results'].includes(g.phase)?g.journey.showcaseLineup||emptyShowcase:emptyShowcase;
  const currentShowcaseBand=()=>showcaseSet(showcaseLineup(),g.journey.secondsLeft);
  const appleMobile=isAppleMobile();
  const preserveExternalAudio=()=>appleMobile&&(showcaseDesk.externalAudio||showcaseLineup().length>0);
  const canLaunchShowcase=()=>!orientationBlocked&&g.phase==='planning'&&g.metrics().canLaunch===true;
  const inlineVideo=createInlineVideo({host,t,onchange:()=>{dirty=true;}});
  const showArtist=id=>{const known=showcaseBand(id);if(known)return known;const name=g.journey.showcaseSelection?.names?.[id];if(!name)return null;const label=g.journey.showcaseSelection?.event?.kind==='dj'&&!/^DJ\b/i.test(name)?'DJ '+name:name;return{id,en:label,ko:label};};
  const canUseLineupDefaults=()=>!orientationBlocked&&g.phase==='planning';
  const showcaseDesk=createShowcaseDesk({host,t,asset,owner:()=>g.owner,canLaunch:canLaunchShowcase,canUseLineupDefaults,
    hidePreparation:()=>true,booking:()=>'',info:()=>({day:g.journey.day,cash:money(g.state.money),ready:canLaunchShowcase(),operation:ui.menu==='operations'?operations():''}),
    launch:(lineup,videoConfig,useLineupDefaults)=>{
    const result=run('launch',{showcaseLineup:lineup,showcaseSelection:videoConfig,useLineupDefaults});
    if(result.success){ui.menu=null;if(videoConfig?.scheduled)ui.liveTab='music';dayDeskMusic.stop();music.suspend();warmRelevantPatrons();}
    return result;
  }});
  const dayDeskMusic=new DayDeskMusic();
  const syncDayDeskMusic=(gesture=false)=>{
    if(stopped||g.phase!=='planning'||showcaseDesk.externalAudio){dayDeskMusic.stop();return;}
    if(orientationBlocked||document.hidden){dayDeskMusic.suspend();return;}
    dayDeskMusic.sync(g.owner,gesture);
  };
  const icon=(key,alt='')=>`<img class="hud-icon" src="${esc(asset('icons/'+key+'.png'))}" alt="${esc(alt)}" draggable="false">`;
  const worldState=()=>({...g.state,owner:g.owner,goldenBell:!orientationBlocked&&!dartsActive?g.goldenBellPresentation:null,phase:g.phase,paused:g.paused||orientationBlocked,showcaseBandId:g.journey.showcaseSelection?.models?.[currentShowcaseBand()]||currentShowcaseBand(),journey:g.journey,floor:g.floor,reaction:g.reaction,inspection:g.inspection,actors:g.actors,orders:g.orders,effects:g.effects,wallWaves:g._festivalFormation?.wallWaves,elapsed:g.elapsed,cleanupReadyWorkers:g.cleanupReadyWorkers,guestExitFinished:g.guestExitFinished});
  const world=createWorld(canvas,{assets,getState:worldState});
  const goldenBellVisual=createGoldenBellVisual({host,canvas,world,g});
  function goldenBellWallet(){
    const e=g.goldenBellPresentation;
    if(!e||!g.playing&&!g.closing)return g.state.money;
    const paid=goldenBellPaidCount(e.count,e.age);
    return Math.max(0,g.state.money-(e.income-paid*e.unit));
  }
  function goldenBellSticker(){
    if(!g.journey.goldenBell?.seen)return '';
    return '<span class="golden-bell-sticker" style="display:inline-block;color:#ffe19d;font-size:.78em;border:1px solid #8d6e3e;border-radius:8px;padding:1px 5px;margin:0 0 0 5px" aria-label="'+t('Golden Bell discovered','\uace8\ub4e0\ubca8 \ubc1c\uacac')+'">&#128276; '+t('Bell','\uace8\ub4e0\ubca8')+'</span>';
  }
  let stopped=false,dirty=true,orientationBlocked=false,lastKey='',previousPhase=g.phase;
  const playStats=new PlayStats({...playStatsConfig,onchange:()=>{dirty=true;}});
  const music=new MusicPlayer({getIndex:()=>g.state.playlist,getPaused:()=>g.journey.musicPaused,tracks:catalog.playlists,baseURL:new URL('.',document.baseURI),onchange:()=>{dirty=true;},onplaystart:event=>playStats.start(event),onqualified:event=>playStats.qualify(event),onended:index=>{if(!orientationBlocked&&!g.journey.musicPaused&&['playing','closing','guide','results'].includes(g.phase)&&g.state.playlist===index)stepMusic(1);}});
  let actionPresentationLive=false;
  function clearActionPresentation(){
    if(!actionPresentationLive)return;
    actionPresentationLive=false;
    actionImpact.clear();
  }
  const albumArt=new AlbumArtLoader({baseURL:base,covers:assets.albumCovers});let requestedAlbumIndex=-1;
  const requestAlbum=(force=false)=>{const index=g.state.playlist;if(!music.awake||(!force&&index===requestedAlbumIndex))return;requestedAlbumIndex=index;albumArt.ensure(index);};
  const syncOrientation=(box=host.getBoundingClientRect())=>{orientationBlocked=box.height>box.width;host.dataset.orientation=orientationBlocked?'portrait':'landscape';orientationGate.hidden=true;if(orientationBlocked){try{window.parent.simbarLandscapeDisplay?.refit();}catch{}}if(orientationBlocked)dartsController?.cancelGesture?.();applyDartsInert();showcaseDesk.setInert(orientationBlocked);if(orientationBlocked)music.suspend();return box;};
  const resize=()=>{const box=syncOrientation(),s=Math.sqrt(box.width/1920*box.height/1080);
    const compactHUD=box.width<=1100||box.height<=500;
    if(compactHUD){
      hudRoot.style.setProperty('--score-width',Math.round(Math.max(134,Math.min(148,box.width*.17)))+'px');
      hudRoot.style.setProperty('--quest-width',Math.round(Math.max(132,Math.min(156,box.width*.18)))+'px');
    }else{
      hudRoot.style.removeProperty('--score-width');hudRoot.style.removeProperty('--quest-width');
    }
    ref.style.width=box.width/s+'px';ref.style.height=box.height/s+'px';ref.style.transform=`scale(${s})`;ref.style.setProperty('--guide-unit',1/Math.max(.01,s)+'px');const title=ref.querySelector('.owner-title');if(title){const fit=Math.min(1,(box.width/s-48)/1480,(box.height/s-48)/900);title.style.transform=`translate(-50%,-50%) scale(${Math.max(.1,fit)})`;}const results=ref.querySelector(".results-ref");if(results){const fit=Math.min(1,(box.width/s-24)/1080,(box.height/s-24)/900);results.style.transform=`translate(-50%,-50%) scale(${Math.max(.1,fit)})`;}inlineVideo.resize();viewMode.resize();world.resize?.();layoutBottomDock();layoutTrackTitles();};
  const closeMenu=(resume=true)=>{const was=ui.menu;ui.menu=null;ui.pendingService=false;ui.petMenuOpen=false;if(resume&&was&&was!=='service'&&!ui.wasPaused)g.act('resume');dirty=true;};
  // Guest orders stay live; management menus retain their pause behavior.
  const openMenu=menu=>{if(viewMode.transitioning||viewMode.viewing&&menu!=='settings')return;if(ui.menu===menu){closeMenu();return;}if(ui.menu)closeMenu();ui.wasPaused=g.paused;ui.menu=menu;ui.floorOpen=false;if(menu==='service'&&g.orders[0])announcedOrders.add(g.orders[0]);if(menu!=='service'&&(g.playing||g.closing)&&!g.paused)g.act('pause',{reason:'menu'});dirty=true;};
  const run=(action,payload={})=>{
    const result=g.act(action,payload);
    if(result.success&&action==='continue'&&g.journey.showcaseSelection?.scheduled)ui.liveTab='music';
    if(action==='festival'&&result.success&&result.code==='festival_started'){
      actionPresentationLive=true;
      actionImpact.show(result.id,g.language);
    }
    if(['pause','lobby','next','retry','start','continue'].includes(action))clearActionPresentation();
    syncPourMotion();dirty=true;return result;
  };
  let dartsController=null,dartsPromise=null,dartsActive=false,dartsOpening=false,dartsOwnsPause=false,dartsRotation=null,dartsMount=null,dartsOpenNonce=0;
  const dartsEntry=()=>hudRoot.querySelector('.petsounds-darts-entry');
  const applyDartsInert=()=>{
    for(const layer of[canvas,hudRoot,ref,css])layer.inert=orientationBlocked||dartsActive;
    if(dartsMount){dartsMount.inert=orientationBlocked;dartsMount.hidden=orientationBlocked||!dartsActive;}
  };
  const finishDarts=(refocus=true)=>{
    if(!dartsActive)return;
    dartsActive=false;dartsOpenNonce++;dartsRotation?.disconnect();dartsRotation=null;
    applyDartsInert();
    if(dartsOwnsPause&&g.playing&&g.owner===2&&g.pauseReason==='darts')run('resume');
    dartsOwnsPause=false;inlineVideo.resumeFromDarts((g.playing||g.closing)&&!orientationBlocked&&!stopped);dirty=true;
    if(refocus&&!stopped&&!orientationBlocked)dartsEntry()?.focus({preventScroll:true});
  };
  function loadDarts(){
    if(dartsPromise)return dartsPromise;
    if(!dartsMount){dartsMount=document.createElement('div');dartsMount.className='petsounds-darts-mount';dartsMount.hidden=true;host.append(dartsMount);}
    const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('./darts.css',import.meta.url).href;
    const ready=new Promise((resolve,reject)=>{link.onload=resolve;link.onerror=reject;document.head.append(link);});
    dartsPromise=Promise.all([import('./darts.js'),ready]).then(([{createDarts}])=>{
      if(stopped){link.remove();return null;}
      dartsController=createDarts({host:dartsMount,onClose:finishDarts,language:()=>g.language,
        handSrc:asset('darts/petsounds-darts-hand.png'),releaseHandSrc:asset('darts/petsounds-darts-release.png')});
      return dartsController;
    }).catch(error=>{link.remove();dartsPromise=null;throw error;});
    return dartsPromise;
  }
  async function openDarts(){
    if(dartsActive||dartsOpening||orientationBlocked||g.owner!==2||!g.playing||viewMode.viewing||viewMode.transitioning||ui.menu&&ui.menu!=='service')return;
    dartsOpening=true;
    try{await inlineVideo.suspendForDarts();}finally{dartsOpening=false;}
    if(stopped||orientationBlocked||g.owner!==2||!g.playing||dartsActive){inlineVideo.resumeFromDarts(!stopped&&(g.playing||g.closing)&&!orientationBlocked);return;}
    dartsOwnsPause=!g.paused;dartsActive=true;
    if(dartsOwnsPause)run('pause',{reason:'darts'});
    music.suspend();applyDartsInert();
    const phaseKey=g.journey.day+':'+g.journey.session,nonce=++dartsOpenNonce;
    try{
      const frame=window.frameElement;
      if(frame?.id==='simbar-landscape-frame'){
        dartsRotation=new MutationObserver(()=>dartsController?.cancelGesture?.());
        dartsRotation.observe(frame.closest('#display')||frame,{attributes:true,attributeFilter:['data-rotated']});
      }
    }catch{/* Parent is not always accessible. */}
    void loadDarts().then(darts=>{
      if(!dartsActive||nonce!==dartsOpenNonce||!darts)return;
      if(stopped||!g.playing||g.owner!==2||phaseKey!==g.journey.day+':'+g.journey.session){finishDarts(false);return;}
      applyDartsInert();darts.open({sessionKey:phaseKey});
    }).catch(()=>{
      if(stopped||!dartsActive||nonce!==dartsOpenNonce)return;
      finishDarts();
      g._say('\ub2e4\ud2b8\ub97c \uc5f4\uc9c0 \ubabb\ud588\uc5b4\uc694. \ub2e4\uc2dc \uc2dc\ub3c4\ud574 \uc8fc\uc138\uc694.','Darts could not load. Please try again.');
    });
  }

  function layoutTrackTitles(){
    const now=performance.now(),gap=24;
    for(const mask of hudRoot.querySelectorAll('.track-title')){
      const runner=mask.querySelector('.track-title-runner'),text=mask.querySelector('.track-title-text');
      if(!runner||!text||!mask.clientWidth)continue;
      const key=mask.closest('[data-playlist]').dataset.playlist+':'+text.textContent;
      const overflowing=text.scrollWidth>mask.clientWidth+1;
      if(overflowing){
        if(!runner.querySelector('.track-title-repeat')){const repeat=text.cloneNode(true);repeat.className='track-title-repeat';repeat.setAttribute('aria-hidden','true');runner.append(repeat);}
        if(!trackMarqueeStarts.has(key))trackMarqueeStarts.set(key,now);
        // Resume the same title after HUD rebuilds instead of restarting on each order.
        if(!mask.classList.contains('is-overflowing'))mask.style.setProperty('--track-marquee-delay',((1000-now+trackMarqueeStarts.get(key))/1000)+'s');
        const distance=text.scrollWidth+gap;
        mask.style.setProperty('--track-marquee-distance',distance+'px');
        mask.style.setProperty('--track-marquee-duration',Math.max(6,distance/28)+'s');
      }else{runner.querySelector('.track-title-repeat')?.remove();trackMarqueeStarts.delete(key);}
      mask.classList.toggle('is-overflowing',overflowing);
    }
  }
  const accurateOrders=()=>t('ACCURATE ORDERS',"\uc815\ud655\ud55c \uc8fc\ubb38");
  const goalsMarkup=()=>g.goals().map((v,i)=>{const goal=g.goalTargets()[i],labels=[t('SERVE ORDERS','주문 제공'),(g.owner!==1?accurateOrders():t('MANUAL PERFECTS','직접 따르기 퍼펙트')),t('BEST COMBO','최고 콤보')];return `<div class="night-goal"><span data-bind="goal${i}">${v>=goal?t('DONE','완료'):(i+1)+'.'} ${labels[i]} ${v}/${goal}</span><i><b data-width="goal${i}" style="width:${Math.min(1,v/goal)*100}%"></b></i></div>`;}).join('');
  const completedNights=()=>g.journey.completedNights||0;
  const growthHint=stage=>stage<2?t('NEXT: July Wants More and first staff / facility investments','다음 해금: 줄라이원츠모어 · 첫 직원과 시설 투자'):stage<3?t('NEXT: after two completed nights, Sound & Lights Lv.1 unlocks the double bill','다음 해금: 영업 2회 완료 + 음향·조명 1레벨 → 합동 공연'):t('Your house is growing. Build a crew and choose your next headline show.','우리 매장이 성장 중입니다. 직원과 시설을 키우고 다음 공연을 기획하세요.');
  const trackStepIcon=next=>'<svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">'+(next?'<path d="M3 3l8 5-8 5z"/><path d="M12.25 3h1.75v10h-1.75z"/>':'<path d="M13 3l-8 5 8 5z"/><path d="M2 3h1.75v10H2z"/>')+'</svg>';
  const allowedTracks=()=>{const tracks=g.metrics().allowedTracks;return Array.isArray(tracks)&&tracks.length?tracks:catalog.playlists.map((_,i)=>i);};
  const trackLabel=track=>{const count=playStats.count(track.trackId),formatted=count===null?null:count.toLocaleString(g.language==='en'?'en-US':'ko-KR');return name(track)+' · '+(formatted===null?(playStats.state==='unavailable'?t('play count unavailable','재생 수 확인 불가'):t('loading play count','재생 수 확인 중')):t(formatted+' plays','재생 '+formatted+'회'));};
  function showcaseEntries(){
    const lineup=showcaseLineup(),selection=g.journey.showcaseSelection||SHOWCASE_MUSIC;
    const fallback=selection.scheduled?null:lineupVideoLinks(lineup,selection.names||{});
    const entries=lineup.map(id=>{
      const band=showArtist(id);
      const label=t(band?.en||id,band?.ko||id);
      return {id,name:label,videoId:selection.videos?.[id]||(!selection.scheduled&&(SHOWCASE_MUSIC.videos[id]||fallback?.videos?.[id]))||null};
    });
    const references=(selection.references||[]).map((ref,i)=>({id:'ref-'+i,name:ref.name+(ref.title?' / '+ref.title:''),videoId:ref.videoId,reference:true,role:ref.role}));
    return selection.event?.kind==='dj'?references:entries;
  }
  function liveConsole(){
    const musicTab=ui.liveTab==='music'||!g.playing,tab=(id,en,ko)=>button('ui:liveTab',g.language==='en'?t(en,ko):`<span class="live-tab-label"><img class="live-tab-icon" src="${esc(asset('ui-reference/mobile-re-v20261114-'+(id==='festival'?'crowd-action':'playlist')+'-icon.png'))}" width="18" height="18" alt="" aria-hidden="true" draggable="false"><span>${t(en,ko)}</span></span>`,{tab:id},`role="tab" aria-selected="${musicTab?id==='music':id==='festival'}" aria-controls="live-${id}" class="${(musicTab?id==='music':id==='festival')?'selected':''}"`);
    const tabs=`<div class="live-console-tabs" role="tablist" aria-label="${t('Live controls','라이브 컨트롤')}">${tab('festival','ACTIONS','\uc561\uc158')}${tab('music','PLAYLIST','재생 목록')}</div>`;
    const showcase=showcaseLineup(),nowId=currentShowcaseBand();
    const videos=g.journey.showcaseSelection||SHOWCASE_MUSIC;
    const tracks=showcaseEntries().map(entry=>{
      const {id,name:label,videoId,reference,role}=entry;
      const url=youtubeVideoUrl(videoId);
      const current=id===nowId||!!videoId&&videoId===inlineVideo.selected;
      const trackContent=`<span class="track-title"><span class="track-title-runner"><span class="track-title-text">${reference?esc(role==='thematic-simbar-curation'?t('Theme pick: ','\ud14c\ub9c8 \uc120\uace1: '):t('YouTube video: ','YouTube \uc601\uc0c1: ')):''}${esc(label)}</span></span></span>`;
      const key='showcase-'+esc(id);
      if(url&&inlineVideo.visible){
        return `<div class="showcase-track-row"><button type="button" class="showcase-track${current?' current':''}" data-inline-video="${esc(videoId)}" data-playlist="${key}" title="${esc(label)}">${trackContent}</button><a class="showcase-external-icon" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(t('Open on YouTube','YouTube\uc5d0\uc11c \uc5f4\uae30'))}" aria-label="${esc(t('Open on YouTube','YouTube\uc5d0\uc11c \uc5f4\uae30'))}: ${esc(label)}">&#8599;</a></div>`;
      }
      if(url)return `<a class="showcase-track${current?' current':''}" data-playlist="${key}" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(label)}">${trackContent}</a>`;
      const search=youtubeSearchUrl(label);
      if(reference||videos.scheduled)return `<span class="showcase-track-unavailable" data-playlist="${key}">${trackContent}<small>${t('No verified clip','\uc601\uc0c1 \ubbf8\ud655\uc778')}</small></span>`;
      return `<a class="showcase-track${current?' current':''}" data-playlist="${key}" href="${esc(search)}" target="_blank" rel="noopener noreferrer">${trackContent}<small>${t('Search','\uac80\uc0c9')}</small></a>`;
    }).join('');
    const referenceNotice=videos.event?.kind==='dj'?(videos.references?.length?t('YouTube videos are DJ theme references, not an actual setlist.','YouTube \uc601\uc0c1\uc740 DJ \uc120\uace1 \ucc38\uace0\uc6a9\uc774\uba70 \uc2e4\uc81c \uc14b\ub9ac\uc2a4\ud2b8\uac00 \uc544\ub2d9\ub2c8\ub2e4.'):t('YouTube videos pending verification','YouTube \uc601\uc0c1 \ud655\uc778 \uc911')):'';
    const thematicNotice=videos.event?.kind==='dj'&&videos.references?.some(ref=>ref.role==='thematic-simbar-curation')?t('No individual artists announced: YouTube videos selected by SIMBAR by genre and era, not the actual setlist.','\uacf5\uc9c0\uc5d0 \uac1c\ubcc4 \uc544\ud2b8\ud2f0\uc2a4\ud2b8\uac00 \uc5c6\uc5b4 \uc7a5\ub974\uc640 \uc2dc\ub300\ubcc4 SIMBAR \uc120\uace1 YouTube \uc601\uc0c1\uc744 \uc81c\uacf5\ud569\ub2c8\ub2e4. \uc2e4\uc81c \uc120\uace1 \ubaa9\ub85d\uc740 \uc544\ub2d9\ub2c8\ub2e4.'):'';
    const youtubeNote=inlineVideo.visible?'':t('Open a video on YouTube.','YouTube\uc5d0\uc11c \uc601\uc0c1\uc744 \uc5ec\uc138\uc694.');
    const playlistLink='';
    const body=musicTab&&showcase.length?`<div class="live-body music-body showcase-now" id="live-music" role="tabpanel"><div class="track-list showcase-track-list" aria-label="${videos.event?.kind==='dj'?t('DJ YouTube videos','DJ YouTube \uc601\uc0c1'):t("Tonight's lineup",'\uc624\ub298\uc758 \ub77c\uc778\uc5c5')}">${referenceNotice?`<p class="showcase-reference-note" title="${esc(thematicNotice||videos.event?.selectionNote||referenceNotice)}">${esc(thematicNotice||referenceNotice)}</p>`:''}${tracks}</div>${youtubeNote?`<p class="showcase-youtube-note"><span>${youtubeNote}</span>${playlistLink}</p>`: ''}</div>`:musicTab?`<div class="live-body music-body" id="live-music" role="tabpanel"><div class="music-transport"><div class="now" data-bind="nowPlaying"></div><div class="music-controls">${button('ui:musicPrevious',trackStepIcon(false),{},'aria-label="'+t('Previous track','이전 곡')+'"')}${button('ui:musicToggle',music.paused||!music.awake||music.blocked||music.failed?'▶':'Ⅱ',{},'aria-label="'+t('Play or pause music','음악 재생 또는 일시정지')+'"')}${button('ui:musicNext',trackStepIcon(true),{},'aria-label="'+t('Next track','다음 곡')+'"')}</div></div><div class="track-list" aria-label="${t('Tonight’s tracks','오늘의 음원 목록')}">${catalog.playlists.map((p,i)=>{const available=allowedTracks().includes(i),label=trackLabel(p);return button('playlist',`<span class="track-number">${String(i+1).padStart(2,'0')}</span><span class="track-title" title="${esc(label)}"><span class="track-title-runner"><span class="track-title-text">${esc(label)}</span></span></span><span class="track-state">${available?(g.state.playlist===i?'♪':''):'🔒'}</span>`,{index:i},`data-playlist="${i}" title="${esc(available?label:t('Not in tonight’s booked lineup','오늘 섭외한 출연진의 곡이 아닙니다'))}" class="${g.state.playlist===i?'current':''}" ${available?'':'disabled'}`);}).join('')}</div></div>`
      :`<div class="live-body festival-body" id="live-festival" role="tabpanel"><div class="festival-summary"><span>${t('AUDIENCE','관객')} <b data-bind="festivalAudience"></b></span><span>${t('ORDERS','주문 빈도')} <b data-bind="festivalOrders"></b></span></div><div class="festival-actions" aria-label="${t('Audience response actions','관객 호응 동작')}">${Festival.actions.map(action=>button('festival',`<span class="festival-action-name">${esc(action.icon||'♪')} ${esc(name(action))}</span><small data-festival-cooldown="${action.id}"></small>`,{id:action.id},`data-festival-action="${action.id}" title="${esc(t('Raise response, cocktail orders and attendance.','손님·공연 호응을 높여 칵테일 주문과 관객 유입을 늘립니다.'))}" aria-pressed="false"`)).join('')}</div><div class="festival-feedback" data-bind="festivalFeedback" aria-live="polite"></div><div class="festival-progress"><i data-width="festivalProgress"></i></div><div class="festival-hint" data-bind="festivalCocktails"></div></div>`;
    return `<section class="ref-panel live-console gold-border ${musicTab?'music-tab':'festival-tab'}" aria-label="${t('Live venue console','공연 라이브 컨트롤')}">${tabs}${body}</section>`;
  }
  function hud(){
    const m=g.metrics(),show=m.show,stageBand=showArtist(currentShowcaseBand()),prefs=g.showFavorites(show).map(i=>name(g.menuEntry(i))).join(' / ');
    const referenceImage=key=>`<img class="reference-button-image" src="${esc(asset('ui-reference/mobile-re-v20261114-'+key+'.png'))}" width="${key==='settings'?49:84}" height="${key==='settings'?45:88}" alt="" aria-hidden="true" draggable="false">`;
    const tool=(im,en,ko,action)=>g.language==='en'
      ?button(action,`<span class="nav-icon">${icon(im)}</span><span class="nav-label">${en}</span>`,{},'class="venue-tool legacy-en-tool"')
      :button(action,`<span class="tool-icon-crop nav-icon">${referenceImage(im)}</span><span class="tool-label-crop" aria-hidden="true">${referenceImage(im)}</span><span class="nav-label tool-label-accessible">${ko}</span>`,{},`class="venue-tool circle-tool" data-reference-button="${im}" aria-label="${esc(ko)}"`);
    const viewing=viewMode.viewing,viewImage=asset('ui-reference/mobile-re-v20261115-view-mode.png'),managementImage=asset('ui-reference/mobile-re-v20261115-management-mode.png');
    const modeImage=`<img class="reference-button-image" src="${esc(viewing?managementImage:viewImage)}" width="84" height="88" alt="" aria-hidden="true" draggable="false">`;
    const modeContent=g.language==='en'
      ?`<span class="view-mode-icon-crop nav-icon">${modeImage}</span><span class="nav-label" data-view-mode-label>${viewing?'MANAGE':'VIEW'}</span>`
      :`<span class="tool-icon-crop view-mode-icon-crop nav-icon">${modeImage}</span><span class="tool-label-crop" aria-hidden="true">${modeImage}</span><span class="nav-label tool-label-accessible" data-view-mode-label>${viewing?'경영모드':'감상모드'}</span>`;
    const modeButton=button('ui:viewMode',modeContent,{},`class="venue-tool view-mode-tool ${g.language==='en'?'legacy-en-tool legacy-en-view':'circle-tool'}" data-view-mode data-view-src="${esc(viewImage)}" data-management-src="${esc(managementImage)}" data-view-label="${t('VIEW','감상모드')}" data-management-label="${t('MANAGE','경영모드')}" aria-label="${t(viewing?'MANAGE':'VIEW',viewing?'경영모드':'감상모드')}" aria-pressed="${viewing}"`);
    return `<header class="venue-topbar">
      ${button('ui:settings',referenceImage('settings'),{},'class="hud-settings reference-button" data-reference-button="settings" aria-label="'+t('Settings','설정')+'"')}
      <div class="hud-score"><span>🏆 ${t('SCORE','점수')} <b data-bind="score"></b></span><span class="green">${t('COMBO','콤보')} ×<b data-bind="combo"></b></span><i class="fever-track"><i data-width="fever"></i></i></div>
      <div class="hud-session"><div class="hud-day"><span>${g.language==='en'?'DAY '+g.journey.day:'날짜 ('+g.journey.day+'일 차)'}</span><span>${t('TIME','시간')} <b data-bind="time"></b></span><small data-bind="nightClock"></small></div><div class="hud-wallet"><span>${t('CASH','자금')} <b data-bind="cash"></b></span>${directVenue()?petCashStack():''}${g.owner===1?`<small class="ff-reputation">${t('REP','\ud3c9\ud310')} ${g.journey.ffSafetyResolved||0}</small>`:''}</div></div>
    </header>
    <section class="quest-panel ref-panel ${ui.questsOpen?'is-open':''}">${button('ui:quests',`<span>${t('QUESTS','퀘스트 목록')}</span><span class="quest-count">${g.goals().filter((v,i)=>v>=g.goalTargets()[i]).length}/3</span><span aria-hidden="true">${ui.questsOpen?'⌃':'⌄'}</span>`,{},`class="quest-toggle" aria-expanded="${ui.questsOpen}" aria-controls="night-quests"`)}<div class="quest-body" id="night-quests">${goalsMarkup()}</div></section>
    <div class="venue-show-badge">${esc(name(ownerVenue(g.owner)))}${goldenBellSticker()}${stageBand?`<strong data-showcase-current="${stageBand.id}">${esc(stageBand.stageEn?t('Fictional stage: ','\uac00\uc0c1 \ubb34\ub300: ')+t(stageBand.stageEn,stageBand.stageKo):t(stageBand.en,stageBand.ko))}</strong>`:show?`<strong>${esc(name(show))}</strong><span title="${esc(prefs)}">${t('FAVORITES','선호 메뉴')} · ${esc(prefs)}</span>`:''}</div>
    <div class="ops-status" data-bind="opsStatus"></div>
    ${g.owner===2&&g.playing&&!viewing?button('ui:darts',`<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="13" r="8"/><circle cx="11" cy="13" r="4.5"/><path d="M11 13l8-8m-2 2V3m0 4h4"/></svg><span>${t('DARTS','\uB2E4\uD2B8')}</span>`,{},`class="petsounds-darts-entry" aria-haspopup="dialog" ${ui.menu&&ui.menu!=='service'?'disabled':''}`):''}
    <nav class="venue-tools bottom-tabs" aria-label="${t('Venue management','베뉴 운영')}">
      ${tool('upgrades','UPGRADE','업그레이드','ui:upgrades')}${tool('events','EVENTS','이벤트','ui:events')}${modeButton}
    </nav>
    ${button('ui:service',`<span class="menu-ready-icon" aria-hidden="true">🍴</span><span class="menu-ready-label">${t('MENU','메뉴 준비')}</span><small class="menu-order-count" data-bind="orderCount"></small>`,{},'class="menu-ready menu-ready-tile" aria-haspopup="dialog" aria-controls="order-dialog"')}
    ${liveConsole()}
    <section class="mood" aria-label="${t('Guest and audience feedback','손님과 관객 평가')}">${[['guestsati',t('RATING','손님 만족도'),'satisfaction'],['perrform',t('HYPE','공연 호응도'),'performance']].map(([im,label,key])=>`<div class="mood-card" data-feedback-meter="${key}" title="${esc(key==='satisfaction'?t('Judged by guests: order accuracy, quality, waiting and comfort.','손님 평가: 주문 정확도·품질·대기 시간·편안함을 반영합니다.'):t('Judged by the audience: actual participation, duration, venue fit and repeated moves.','관객 평가: 실제 참여 인원·시간·공연 분위기·반복 동작을 반영합니다.'))}">${icon(im)}<div class="mood-copy"><div class="mood-label">${label}</div><div class="percent" data-bind="${key}Pct"></div></div><div class="mood-meter"><i data-width="${key}" style="background:${key==='performance'?'#54dbfc':'#ffb330'}"></i></div></div>`).join('')}</section>
    <div class="toast" role="status" aria-live="polite" data-bind="toast" hidden></div>
    <canvas id="mini-map" width="216" height="200" hidden aria-hidden="true"></canvas>`;
  }
  let lobbyBirthdayStart=null,lobbyBirthdayOwner=-1;
  function lobby(){
    const now=performance.now();
    if(lobbyBirthdayStart===null||(g.owner===1&&lobbyBirthdayOwner!==1))lobbyBirthdayStart=now;
    lobbyBirthdayOwner=g.owner;
    const birthdayAge=Math.max(0,(now-lobbyBirthdayStart)/1000);
    const j=g.journey,active=j.inProgress||(j.booking&&!j.booking.locked&&!j.booking.completed),descriptions=[t('Darling, come play live tonight.','자기야 오늘밤 라이브 하러와'),t('Rock&Roll for life.','평생 Rock&Roll'),t('What shall we listen to tonight?','오늘밤은 무슨 음악을 들을까?')];
    return `<div class="title-screen pixel-art" style="background-image:url('${esc(asset(ownerVenue(g.owner).file))}'),url('${esc(asset(ownerVenue(g.owner).background))}')"><div class="owner-title">${button('ui:settings',t('SETTINGS','설정'),{},'class="settings-entry"')}<div class="title-eyebrow">${t('SEOUL AFTER DARK / LIVE HOUSE STORIES','서울의 밤 / 라이브하우스 스토리')}</div><div class="simbar-logo simbar-logo-image"><img src="${esc(asset('branding/simbar-title-logo.jpg'))}" alt="SIMBAR: Indie Live Club Tycoon" width="843" height="628" style="width:auto;height:108px;max-width:288px;object-fit:contain" draggable="false"></div><div class="title-subtitle">${t('CHOOSE YOUR OWNER. TAKE THE NIGHT.','사장을 선택하고, 오늘의 밤을 시작하세요.')}</div><div class="owner-grid">${catalog.owners.map((o,i)=>button('owner',`<i class="owner-line"></i><img src="${esc(asset(['owner-female.png','owner-ff.png','owner-pet.png'][i]))}" alt="${esc(name(o))}" draggable="false">${i===1?lobbyEdisonBirthday(asset,birthdayAge):''}<span class="badge">${g.owner===i?t('SELECTED','선택됨'):'0'+(i+1)}</span><span class="owner-name">${esc(name(o))}</span><span class="owner-description">${esc(descriptions[i])}</span>`,{index:i},`class="owner-card ${g.owner===i?'selected':''}" style="--owner-accent:${['#ff5996','#51e8f2','#ffc459'][i]}"`)).join('')}</div><div class="owner-selection">${t('YOUR OWNER / ','선택한 사장 / ')}${esc(name(catalog.owners[g.owner]))} / ${esc(name(ownerVenue(g.owner)))}</div><div class="mode-cards">${[false,true].map(challenge=>button('ui:mode',`<b>${challenge?t('CHALLENGE NIGHT','도전의 밤'):t('COZY NIGHT','여유로운 밤')}</b><small>${challenge?t('3 MIN / FASTER ORDERS, HIGHER GOALS','3분 / 빠른 주문과 더 높은 목표'):t('3 MIN / RELAXED ORDERS','3분 / 여유로운 주문과 대기 시간')}</small>`,{challenge},`class="mode-card ${ui.mode===challenge?'selected':''}" ${active?'disabled':''}`)).join('')}</div><div class="selected-mode">${ui.mode?t('CHALLENGE NIGHT SELECTED / HIGHER GOALS','도전의 밤 선택 / 더 높은 목표'):t('COZY NIGHT SELECTED / A GENTLER PACE','여유로운 밤 선택 / 여유로운 진행')}</div><div class="title-actions">${g.hasSave?button('continue',j.floorClosing?t('CONTINUE AFTER-SHOW FLOOR MISSIONS','공연 후 홀 정리 이어하기'):j.inProgress?t('CONTINUE SAVED NIGHT / ','저장한 영업 이어하기 / ')+clock(j.secondsLeft):j.booking&&!j.booking.locked&&!j.booking.completed?t('CONTINUE DAY PLANNING','낮 기획·섭외 이어하기'):t('REVIEW LAST NIGHT','지난 영업 결과 보기')):''}${!active?button('start',t('PLAN THE DAY / BUILD A LINEUP','낮 공연 기획·섭외 시작'),{challenge:ui.mode}):''}</div><div class="title-progress">${t('DAY','일 차')} ${j.day} / ${t('RANK','등급')} ${rank()} / ${j.xp.toLocaleString()} XP / ${t('BEST','최고 점수')} ${j.bestScore.toLocaleString()}</div></div></div>`;
  }
  function guide(){const step=g.journey.guideStep,copy=(g.owner!==1?petGuide[g.language==='en'?1:0][step]:null)||(g.language==='en'?guideEn:guideKo)[step],[exampleFlow,exampleText]=copy[2].split("\n\n");return `<div class="screen-shade"><section class="modal-ref guide-ref">${button('ui:settings',t('SETTINGS','설정'),{},'class="settings-entry"')}<div class="guide-number">${t('WELCOME / ','처음 오셨나요? / ')}${step+1} / 3</div><h1>${copy[0]}</h1><div class="guide-steps">${[0,1,2].map(i=>`<i class="${i<=step?'active':''}"></i>`).join('')}</div><div class="guide-body">${copy[1]}</div><div class="guide-example"><span class="guide-example-flow">${esc(exampleFlow)}</span><span class="guide-example-gap">${"\n\n"}</span>${esc(exampleText)}</div>${button('guide',step===2?t('OPEN THE DOORS','영업 시작'):t('NEXT','다음'),{},'class="guide-next"')}<div class="guide-footer">${t('Take your time. The doors open after this guide.','천천히 살펴보세요. 안내가 끝나면 영업을 시작합니다.')}</div></section></div>`;}
  const mobileSettlement=window.matchMedia('(orientation: landscape) and (pointer: coarse) and (hover: none)');
  const settlementReduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  const settlementKey=()=>g.owner+':'+g.journey.settledSession;
  let freshSettlement=null;
  let settlement=null,settlementAudio=null,settlementFocus=false;

  const settlementMoney=(value,signed=false)=>{
    const n=Math.round((Number(value)||0)*1000);
    return (n<0?'\u2212':signed&&n>0?'+':'')+'\u20a9'+Math.abs(n).toLocaleString('ko-KR');
  };
  const settlementText=(value,kind)=>{
    if(kind==='money'||kind==='signed')return settlementMoney(value,kind==='signed');
    const n=(Number(value)||0).toLocaleString(g.language==='en'?'en-US':'ko-KR');
    return kind==='xp'?'+'+n:kind==='guests'?n+t(' guests','\uba85'):n;
  };
  const settlementNumber=(key,value,kind='',delay=120,duration=610,tag='strong')=>{
    const target=Number(value)||0;
    const currentLabel=settlementText(target,kind),len=currentLabel.length;
    const fitStyle=(kind==='money'||kind==='signed')&&len>8?`style="--count-font:${len>14?12:len>12?15:len>10?18:21}"`:'';
    return `<${tag} class="settlement-count" ${fitStyle} data-count-key="${key}" data-count-value="${target}" data-count-kind="${kind}" data-count-delay="${delay}" data-count-duration="${duration}" aria-label="${esc(settlementText(target,kind))}">${settlementText(target,kind)}</${tag}>`;
  };
  const settlementState=()=>{
    const key=settlementKey();
    if(settlement?.key!==key)settlement={key,restored:key!==freshSettlement||!g.journey.settledSession,details:false,tracks:Object.create(null)};
    return settlement;
  };
  function settlementBand(){
    const j=g.journey,m=g.metrics();
    const show=m.show||Campaign.show(j.booking?.showId);
    const venue=g.owner===2?t('Pet Sounds','\ud3ab\uc0ac\uc6b4\uc988'):name(ownerVenue(g.owner));
    const freewill=t('Freewill','\ud504\ub9ac\uc70c'),july=t('JulyWantsMore','\uc904\ub77c\uc774\uc6d0\uce20\ubaa8\uc5b4');
    const band=show?.id==='freewill'?freewill:show?.id==='july'?july:show?.id==='double'?freewill+' \u00d7 '+july:name(show);
    const concert=show?.id==='double'?t('Double bill','\ud569\ub3d9 \uacf5\uc5f0'):show?t('Live show','\uacf5\uc5f0'):'';
    const chosen=showcaseLineup().map(id=>name(showArtist(id))).filter(Boolean);
    return chosen.length?{venue,band:chosen.join(' / '),concert:g.journey.showcaseSelection?.event?.kind==='dj'?t('DJ set','DJ \uc120\uace1'):t('Live show','\uacf5\uc5f0')}:{venue,band,concert};
  }
  function settlementBandLine({venue,band,concert},includeVenue=true){
    const bandLine=band?` <span aria-hidden="true">\u00b7</span> <strong class="settlement-band">${esc(band)}</strong>${concert?' '+concert:''}`:'';
    return (includeVenue?esc(venue):'')+bandLine;
  }
  function settlementStars(){
    const j=g.journey;
    const stars=Math.max(0,Math.min(3,Number(j.resultStars)||0));
    const starMarkup=`<div class="settlement-rating" aria-label="${esc(stars+t(' out of 3 stars',' / 3 \ubcc4\uc810'))}"><span class="settlement-star-list" aria-hidden="true">${[1,2,3].map(i=>`<span class="settlement-star ${i<=stars?'is-earned is-landed':''}" data-star="${i}"><span class="settlement-star-mark">\u2605</span>${i<=stars?'<span class="settlement-star-ring"></span><span class="settlement-star-sparks"></span>':''}</span>`).join('')}</span><b aria-hidden="true">${stars} / 3</b></div>`;
    return starMarkup;
  }
  const settlementProfit=()=>{
    const j=g.journey;
    return j.resultProfit-(showcaseLineup().length?(Number(j.resultTicketIncome)||0):0);
  };
  function mobileResults(){
    const j=g.journey,s=settlementState(),{venue,...band}=settlementBand();
    const lineup={venue,...band},bandLine=settlementBandLine(lineup),starMarkup=settlementStars();
    const title=j.day+t(' Day \u00b7 Last Call','\uc77c \ucc28 \u00b7 \uc601\uc5c5 \ub9c8\uac10');
    const header=`<header class="settlement-head"><div><h1 id="mobile-settlement-title" tabindex="-1">${esc(title)}</h1><div class="settlement-subtitle">${bandLine}</div></div><div class="settlement-head-right">${starMarkup}${button('ui:settings',t('Settings','\uc124\uc815'),{},'class="settlement-settings"')}</div></header>`;
      const goals=g.goals(),targets=g.goalTargets(),labels=[t('Serve orders','\uc8fc\ubb38 \uc81c\uacf5'),(g.owner!==1?t('Accurate orders',"\uc815\ud655\ud55c \uc8fc\ubb38 "):t('Perfect pours','\uc9c1\uc811 \ud37c\ud399\ud2b8')),t('Best combo','\ucd5c\uace0 \ucf64\ubcf4')],stage=Campaign.stage(completedNights());
      const goalRows=goals.map((v,i)=>`<div class="settlement-goal"><i class="${v>=targets[i]?'is-done':''}" aria-label="${v>=targets[i]?t('Done','\uc644\ub8cc'):t('Missed','\ubbf8\ub2ec\uc131')}">${v>=targets[i]?'\u2713':'\u2013'}</i><span>${labels[i]}</span><span class="settlement-goal-value">${settlementNumber('goal'+i,v,'',100+i*45,480,'b')} / ${targets[i]}</span></div>`).join('');
      const stat=(label,key,value,kind,delay,duration)=>`<div><span>${label}</span>${settlementNumber(key,value,kind,delay,duration)}</div>`;
      const summary=`<div class="settlement-summary-grid"><div class="settlement-goals"><h2>${t("Today's goals",'\uc624\ub298\uc758 \ud018\uc2a4\ud2b8')}</h2>${goalRows}</div><div class="settlement-summary-stats">${stat(t('Operating profit','\uc601\uc5c5 \uc21c\uc774\uc775'),'profit',settlementProfit(),'signed',120,760)}${stat(t('Orders served','\uc644\ub8cc \uc8fc\ubb38 \uc218'),'orders',j.resultServed,'',130,510)}${stat(t('XP earned','\ud68d\ub4dd \uacbd\ud5d8\uce58'),'xp',j.resultXP,'xp',200,640)}</div></div>`;
      const row=(label,value)=>`<div><span>${label}</span><strong>${value}</strong></div>`;
      const campaignGrowth=j.booking?.deskVersion===2&&!showcaseLineup().length?(completedNights()===1?t('Unlocked: JulyWantsMore, first hire and level-one facilities.','\ud574\uae08 \uc644\ub8cc: \uc904\ub77c\uc774\uc6d0\uce20\ubaa8\uc5b4 \u00b7 \uccab \uc9c1\uc6d0 \uace0\uc6a9 \u00b7 \uc2dc\uc124 1\ub808\ubca8.'):completedNights()===2?t('Unlocked: promoter. Sound & Lights Lv.1 unlocks the double bill.','\ud574\uae08 \uc644\ub8cc: \ud64d\ubcf4 \uc9c1\uc6d0 \u00b7 \uc74c\ud5a5\u00b7\uc870\uba85 1\ub808\ubca8 \uad6c\ub9e4 \uc2dc \ud569\ub3d9 \uacf5\uc5f0.'):growthHint(stage)):'';
      const details=`<div id="mobile-settlement-details" class="settlement-detail-body">${row((g.owner!==1?t('Score / combo / accurate orders',"\uc810\uc218 / \ucd5c\uace0 \ucf64\ubcf4 / \uc815\ud655\ud55c \uc8fc\ubb38"):t('Score / combo / perfect pours','\uc810\uc218 / \ucd5c\uace0 \ucf64\ubcf4 / \ud37c\ud399\ud2b8')),[j.score,j.bestCombo,j.manualPerfects].map(n=>settlementText(n,'')).join(' / '))}${row(t('Bonus / floor bonus','\ubcf4\ub108\uc2a4 / \ud640 \ubbf8\uc158 \ubcf4\ub108\uc2a4'),settlementMoney(j.resultBonus,true)+' / '+settlementMoney(j.resultFloorBonus))}${row(t('Attendance','\uad00\uac1d'),settlementText(j.resultAttendance,'guests'))}${row(t('Best score','\ucd5c\uace0 \uc810\uc218'),settlementText(j.bestScore,'')+(j.resultNewRecord?t(' \u00b7 New record!',' \u00b7 \ucd5c\uace0 \uc810\uc218 \uacbd\uc2e0!'):''))}${campaignGrowth?`<p>${esc(campaignGrowth)}</p>`:''}<p>${t('Progress saved. Invest in staff and facilities at the next daytime desk.','\uc9c4\ud589 \uc0c1\ud669 \uc800\uc7a5 \uc644\ub8cc. \ub2e4\uc74c \ub0ae \uae30\ud68d\uc2e4\uc5d0\uc11c \uc9c1\uc6d0\uacfc \uc2dc\uc124\uc5d0 \ud22c\uc790\ud560 \uc218 \uc788\uc2b5\ub2c8\ub2e4.')}</p></div>`;
      const content=`${s.details?details:summary}<nav class="settlement-links">${button('ui:settlementDetails',(s.details?'\u2212':'\uff0b')+' '+t('Settlement details','\uc815\uc0b0 \uc0c1\uc138'),{},'aria-expanded="'+s.details+'"')}</nav>`;
      const footer=`<footer class="settlement-actions">${button('retry',t('Replan this day','\uc774\ub0a0 \ub2e4\uc2dc \uae30\ud68d'))}${button('lobby',t('Back to lobby','\ub85c\ube44\ub85c \ub3cc\uc544\uac00\uae30'))}${button('next',t('Plan next day','\ub2e4\uc74c \ub0a0 \ub0ae \uae30\ud68d'),{},'class="settlement-primary"')}</footer>`;
    return `<div class="screen-shade"><section class="modal-ref mobile-results" data-settlement-view="summary" role="dialog" aria-modal="true" aria-labelledby="mobile-settlement-title">${header}${content}${footer}</section></div>`;
  }
  function wakeSettlementSound(){
    if(settlementReduce.matches||g.journey.musicPauseIntent||orientationBlocked||preserveExternalAudio())return;
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context)return;
    try{
      if(!settlementAudio)settlementAudio=new Context();
      if(settlementAudio.state==='suspended')void settlementAudio.resume().catch(()=>{});
    }catch{}
  }
  function playSettlementStamp(index){
    const ctx=settlementAudio;
    if(!ctx||ctx.state!=='running'||g.journey.musicPauseIntent||settlementReduce.matches||preserveExternalAudio())return;
    const time=ctx.currentTime;
    for(const [type,frequency,level,duration] of [['sine',106+index*12,.14,.14],['triangle',276+index*44,.035,.09]]){
      const wave=ctx.createOscillator(),gain=ctx.createGain();
      wave.type=type;
      wave.frequency.setValueAtTime(frequency,time);
      wave.frequency.exponentialRampToValueAtTime(frequency*.56,time+duration);
      gain.gain.setValueAtTime(.001,time);
      gain.gain.exponentialRampToValueAtTime(level,time+.006);
      gain.gain.exponentialRampToValueAtTime(.001,time+duration);
      wave.connect(gain).connect(ctx.destination);
      wave.onended=()=>{wave.disconnect();gain.disconnect();};
      wave.start(time);
      wave.stop(time+duration+.012);
    }
  }
  let lastBellSound=null;
  function maybeGoldenBellSound(bell){
    if(!bell||bell===lastBellSound||bell.age<1.18)return;
    lastBellSound=bell;
    const ctx=settlementAudio;
    // Never open, resume or compete for an audio session for a floor effect.
    if(bell.age>1.75||!music.playing||!ctx||ctx.state!=='running'||g.journey.musicPauseIntent||
      settlementReduce.matches||preserveExternalAudio())return;
    const at=ctx.currentTime;
    [392,523.25,659.25].forEach((frequency,i)=>{
      const begin=at+i*.09;
      for(const [ratio,volume,tail] of [[1,.024,1.05],[2.4,.008,.54]]){
        const wave=ctx.createOscillator(),gain=ctx.createGain();
        wave.frequency.setValueAtTime(frequency*ratio,begin);
        gain.gain.setValueAtTime(.0001,begin);
        gain.gain.exponentialRampToValueAtTime(volume,begin+.01);
        gain.gain.exponentialRampToValueAtTime(.0001,begin+tail);
        wave.connect(gain).connect(ctx.destination);
        wave.onended=()=>{wave.disconnect();gain.disconnect();};
        wave.start(begin);wave.stop(begin+tail+.015);
      }
    });
  }
  let settlementNodes=null;
  function syncSettlementMotion(now=performance.now()){
    if(!settlementNodes||settlementNodes.finished)return;
    const {modal,numbers,stars,rating}=settlementNodes, s=settlementState();
    const clock=s.tracks.summary??(s.tracks.summary={start:now,stamps:0,done:s.restored});
    const visible=!document.hidden&&!orientationBlocked&&ui.menu!=='settings';
    if(settlementReduce.matches||!visible)clock.done=true;
    const age=clock.done?Infinity:now-clock.start,timing=980;
    if(age>timing+800)clock.done=true;
    for(const node of numbers){
      const d=node.dataset, target=Number(d.countValue),p=Math.max(0,Math.min(1,(age-d.countDelay)/d.countDuration));
      const val=p===1?target:Math.sign(target)*Math.floor(Math.abs(target)*(1-Math.pow(1-p,2.65)));
      const label=settlementText(val,d.countKind);
      if(node.textContent!==label)node.textContent=label;
    }
    let earned=0;
    stars.forEach((node,index)=>{
      const delta=age-timing-index*175;
      const landed=delta>=0,stamping=delta>=-120&&delta<300;
      if(landed)earned++;
      node.classList.toggle('is-landed',landed);
      node.classList.toggle('is-stamping',stamping);
      if(stamping){
        const enter=Math.max(0,Math.min(1,(delta+120)/120)),bounce=Math.max(0,Math.min(1,delta/200)),pulse=Math.max(0,Math.min(1,delta/260));
        const scale=delta<0?1.22+.93*(1-enter):1+.22*Math.cos(bounce*3.1*Math.PI)*Math.pow(1-bounce,2);
        node.style.setProperty('--stamp-offset',-17*(1-enter));
        node.style.setProperty('--stamp-turn',(-14*(1-enter))+'deg');
        node.style.setProperty('--stamp-scale',scale);
        node.style.setProperty('--stamp-opacity',enter);
        node.style.setProperty('--stamp-ring-scale',.56+1.7*pulse);
        node.style.setProperty('--stamp-ring-opacity',delta<0?0:.9*(1-pulse));
      }
      if(landed&&index>=clock.stamps&&delta<170&&visible)playSettlementStamp(index);
    });
    clock.stamps=Math.max(clock.stamps,earned);
    const label=earned+' / 3';
    if(rating.textContent!==label)rating.textContent=label;
    if(clock.done)settlementNodes.finished=true;
  }
  function bindSettlementMotion(){
    const modal=ref.querySelector('[data-settlement-view]');
    settlementNodes=modal?{modal,numbers:[...modal.querySelectorAll('.settlement-count')],stars:[...modal.querySelectorAll('.settlement-star.is-earned')],rating:modal.querySelector('.settlement-rating>b')}:null;
    if(!settlementNodes)return;
    syncSettlementMotion();
    if(settlementFocus){modal.querySelector('h1')?.focus({preventScroll:true});settlementFocus=false;}
  }

  function settlementMediaChanged(){dirty=true;}
  mobileSettlement.addEventListener('change',settlementMediaChanged);
  function results(){
    const j=g.journey,bandline=settlementBandLine(settlementBand()),stars=settlementStars();
    const goalNames=[t('SERVE ORDERS','\uc8fc\ubb38 \uc81c\uacf5'),(g.owner!==1?accurateOrders():t('MANUAL PERFECTS','\uc9c1\uc811 \ub530\ub974\uae30 \ud37c\ud399\ud2b8')),t('BEST COMBO','\ucd5c\uace0 \ucf64\ubcf4')];
    const launchLabel=`${j.day}${t(' DAY / LAST CALL','\uc77c \ucc28 / \uc601\uc5c5 \ub9c8\uac10')}`;
    const title=`<h1 id="pc-settlement-title" tabindex="-1">${esc(launchLabel)}</h1><div class="result-show-name">${bandline}</div>`;
    const wrap=(body,cls='')=>`<div class="screen-shade"><section class="modal-ref results-ref desktop-results ${cls}" data-settlement-view="summary" role="dialog" aria-modal="true" aria-labelledby="pc-settlement-title">${body}</section></div>`;
    const campaign=j.booking?.deskVersion===2,stage=Campaign.stage(completedNights()),targets=g.goalTargets();
    const n=(key,val,kind='',delay=100,duration=590)=>settlementNumber(key,val,kind,delay,duration,'b');
    const rank=`${n('score',j.score)}${t(' POINTS / BEST COMBO x','\uc810 / \ucd5c\uace0 \ucf64\ubcf4 x')}${n('combo',j.bestCombo)} / ${(g.owner!==1?t('ACCURATE ORDERS ',"\uc815\ud655\ud55c \uc8fc\ubb38 "):t('PERFECT POURS ','\ud37c\ud399\ud2b8 '))}${n('perfect',j.manualPerfects)}`;
    const goals=g.goals().map((v,i)=>`<div class="result-goal" style="color:${v>=targets[i]?'#8ced94':'#b3c4de'}">${v>=targets[i]?t('DONE','\uc644\ub8cc'):t('MISSED','\ubbf8\ub2ec\uc131')} &nbsp; ${goalNames[i]} <span class="desktop-goal-count">${n('goal'+i,v,'',100+i*45,480)} / ${targets[i]}</span></div>`).join('');
    const row=(label,key,val,kind,delay,duration)=>`<div><span>${label}</span>${settlementNumber(key,val,kind,delay,duration)}</div>`;
    const stats=row(t('OPERATING PROFIT','\uc601\uc5c5 \uc21c\uc774\uc775'),'profit',settlementProfit(),'signed',120,760)+row(t('ORDERS SERVED','\uc644\ub8cc \uc8fc\ubb38 \uc218'),'orders',j.resultServed,'',130,510)+row(t('XP EARNED','\ud68d\ub4dd \uacbd\ud5d8\uce58'),'xp',j.resultXP,'xp',200,640);
    const progress=`<div class="result-progress">${t('BONUS','\ubcf4\ub108\uc2a4')} ${n('bonus',j.resultBonus,'signed',140,640)} / ${t('GUESTS','\uad00\uac1d')} ${n('attendance',j.resultAttendance,'',200,640)} / ${t('FLOOR BONUS','\ud640 \ubbf8\uc158 \ubcf4\ub108\uc2a4')} ${n('floorBonus',j.resultFloorBonus,'money',260,640)}</div>`;
    const growth=campaign&&!showcaseLineup().length?`<div class="result-growth">${esc(completedNights()===1?t('UNLOCKED: July Wants More, your first staff hire and level-one facilities. Invest at tomorrow\u2019s desk.','\ud574\uae08 \uc644\ub8cc: \uc904\ub77c\uc774\uc6d0\uce20\ubaa8\uc5b4 \u00b7 \uccab \uc9c1\uc6d0 \uace0\uc6a9 \u00b7 \uc2dc\uc124 1\ub808\ubca8. \ub2e4\uc74c \ub0ae \uae30\ud68d\uc2e4\uc5d0\uc11c \ud22c\uc790\ud558\uc138\uc694.'):completedNights()===2?t('UNLOCKED: promoter and the double bill with Sound & Lights Lv.1.','\ud574\uae08 \uc644\ub8cc: \ud64d\ubcf4 \uc9c1\uc6d0 \u00b7 \uc74c\ud5a5\u00b7\uc870\uba85 1\ub808\ubca8 \uad6c\ub9e4 \uc2dc \ud569\ub3d9 \uacf5\uc5f0.'):growthHint(stage))}</div>`:'';
    const actions=`<div class="result-actions">${button('retry',t('PLAN THIS DAY AGAIN','\uc774\ub0a0 \ub2e4\uc2dc \uae30\ud68d'))}${button('next',t('PLAN NEXT DAY','\ub2e4\uc74c \ub0a0 \ub0ae \uae30\ud68d'))}${button('lobby',t('BACK TO LOBBY','\ub85c\ube44\ub85c \ub3cc\uc544\uac00\uae30'))}</div>`;
    return wrap(`${button('ui:settings',t('SETTINGS','\uc124\uc815'),{},'class="settings-entry"')}${title}<div class="results-rank">${rank}</div>${stars}<div class="result-goals">${goals}</div><div class="result-stats">${stats}</div>${progress}<div class="result-record">${j.resultNewRecord?t('NEW HIGH SCORE!','\ucd5c\uace0 \uc810\uc218 \uacbd\uc2e0!'):t('BEST SCORE ','\ucd5c\uace0 \uc810\uc218 ')+n('best',j.bestScore)}</div>${growth}${actions}<div class="result-saved">${t('PROGRESS SAVED / STAFF AND FACILITY INVESTMENTS ARE AVAILABLE AT YOUR DAYTIME DESK','\uc9c4\ud589 \uc0c1\ud669 \uc800\uc7a5 \uc644\ub8cc / \ub2e4\uc74c \ub0ae \uae30\ud68d\uc2e4\uc5d0\uc11c \uc9c1\uc6d0\uacfc \uc2dc\uc124\uc5d0 \ud22c\uc790\ud560 \uc218 \uc788\uc2b5\ub2c8\ub2e4.')}</div>`,campaign?'campaign-results':'');
  }
  function pause(){return `<div class="screen-shade pause-shade"><section class="modal-ref pause-ref"><h1>${t('SERVICE PAUSED','일시정지')}</h1><p>${t('Return to the floor, or save this night for later.','영업을 계속하거나 저장 후 나중에 이어서 할 수 있습니다.')}</p>${button('resume',t('RETURN TO THE FLOOR','영업으로 돌아가기'))}${button('lobby',t('SAVE & LOBBY','저장 후 로비로'))}${button('ui:settings',t('SETTINGS','설정'))}</section></div>`;}
  function settings(){return `<div class="screen-shade settings-shade"><section class="modal-ref settings-ref"><h1>${t('SETTINGS','설정')}</h1><h2>${t('LANGUAGE','언어')}</h2><div class="language-choices">${button('language','한국어',{language:'ko'},`class="${g.language==='ko'?'selected':''}"`)}${button('language','English',{language:'en'},`class="${g.language==='en'?'selected':''}"`)}</div><div class="settings-game-actions">${button('ui:fullscreen',t('FULL SCREEN','전체 화면'))}${g.playing||g.closing?button('ui:holdPause',t('PAUSE THE GAME','게임 일시 정지')):''}</div><p>${t('Changes apply immediately and are saved for next time.','언어는 즉시 적용되며 다음 실행에도 유지됩니다.')}</p>${button('ui:close',t('RETURN','돌아가기'),{},'class="close"')}</section></div>`;}

  function operations(){
    const s=g.state,page=ui.opPage,planning=g.phase==='planning';let body='';
    if(page===3)body=`<h2 style="font-size:24px;color:#e0efcc;text-align:center">${t('FANS','팬')} ${s.fans} / ${t('SATISFACTION','만족도')} ${percent(s.satisfaction)}% / ${t('SHOW RESPONSE','공연 호응도')} ${percent(s.performance)}%</h2><p style="text-align:center;font-size:19px">${t('TONIGHT’S POURS','오늘 서빙')} ${s.pours} / ${t('OPEN TABS','대기 주문')} ${g.orders.length} / ${t('SUCCESSFUL EVENTS','성공한 이벤트')} ${s.completedEvents}</p>${g.orders.length?g.orders.map((o,i)=>`<p style="font-size:20px;line-height:36px;color:${i?'#c7d6ef':'#fcd46b'}">${i+1}. ${esc(o.name)}　${esc(name(g.menuEntry(o.item)))}　${t('PATIENCE','남은 대기')} ${Math.ceil(o.patience)}${t(' SEC','초')}</p>`).join(''):`<p style="font-size:23px;text-align:center;margin-top:80px">${t('No open tabs. Keep the music playing and enjoy the crowd.','대기 중인 주문이 없습니다. 음악과 함께 손님들의 분위기를 즐겨 보세요.')}</p>`}`;
    else body=(page===0?catalog.staff:page===1?catalog.upgrades:catalog.events).map((item,i)=>{
      let title=name(item),description=(page===0?staffDescriptions:page===1?upgradeDescriptions:eventDescriptions)[i][g.language==='en'?1:0],label='',disabled=false,reason='',cost=0,action=page===0?'hire':page===1?'upgrade':'event';
      if(page===0){title+=` / ${t('WAGE EVERY 60 SEC ','60초마다 급여 ')}${money(item.wage)}`;cost=item.cost;label=s.staff[i]?s.wageDebt?t('OFF DUTY / WAGES DUE','근무 중단 / 급여 미지급'):t('HIRED / ON DUTY','고용 완료 / 근무 중'):t('HIRE ','고용 ')+money(cost);disabled=!!s.staff[i];}
      else if(page===1){title+=` / ${t('LEVEL','레벨')} ${s.upgrades[i]}/3`;cost=item.cost[s.upgrades[i]]||0;label=s.upgrades[i]>=3?t('MAX LEVEL','최고 레벨'):t('UPGRADE ','업그레이드 ')+money(cost);disabled=s.upgrades[i]>=3;}
      else{cost=item.cost;label=s.activeEvent===i?t('LIVE ','진행 중 ')+clock(s.eventRemaining):s.activeEvent>=0?t('AN EVENT IS RUNNING','다른 이벤트 진행 중'):s.cooldowns[i]>0?t('COOLDOWN ','재개최 대기 ')+clock(s.cooldowns[i]):t('BOOK ','개최 ')+money(cost);disabled=planning||s.activeEvent>=0||s.cooldowns[i]>0;if(planning)reason=t('Available during night service.','밤 영업 중에 개최할 수 있습니다.');}
      if(page<2&&!disabled){const gate=typeof g.purchaseGate==='function'?g.purchaseGate(action,i):Campaign.purchaseGate(action,i,page===1?s.upgrades[i]+1:1,completedNights());if(!gate.allowed){disabled=true;reason=t(`Unlocks after ${gate.requiredNights} completed night(s).`, `영업 ${gate.requiredNights}회 완료 후 해금됩니다.`);}else if(s.money<cost){disabled=true;reason=t('More cash needed: ','현금 부족: ')+money(cost-s.money);}}
      return `<article class="operations-item ${reason?'purchase-locked':''}"><div><h3>${esc(title)}</h3><p style="white-space:pre-line">${esc(description)}</p>${reason?`<p class="purchase-reason">${esc(reason)}</p>`:''}${page===1&&i===1&&s.upgrades[i]===0?`<p class="purchase-unlock">${t('Lv.1 + two completed nights unlocks the Freewill × July double bill.','1레벨 + 영업 2회 완료 → 프리윌 X 줄라이원츠모어 합동 공연 해금')}</p>`:''}</div><div class="operation-purchase-actions">${button(action,esc(label),{index:i},disabled?'disabled':'')}</div></article>`;
    }).join('');
    return `<div class="screen-shade management-overlay"><section class="modal-ref operations-ref"><h1>SIMBAR / ${t('HOUSE MANAGEMENT','매장 관리')}</h1>${button('ui:close',planning?t('BACK TO PLANNING X','기획실로 X'):t('CLOSE X','닫기 X'),{},'class="operations-close"')}<div class="operations-wallet">${t('CASH','현금')} ${money(s.money)} / ${s.wageDebt?t('WAGES DUE ','미지급 급여 ')+money(s.wageDebt):t('PAYROLL ','급여 ')+money(g.payroll)+' / '+clock(s.wageTimer)} / ${planning?t('INVEST BEFORE OPENING','영업 전 투자'):t('PAUSED WHILE MANAGING','관리 중 일시 정지')}</div><div class="operations-tabs">${[t('STAFF','직원'),t('FACILITIES','시설'),t('EVENTS','이벤트'),t('GUEST INFO','손님 정보')].map((label,i)=>button('ui:opPage',label,{index:i},`class="${page===i?'selected':''}"`)).join('')}</div><div class="operations-list">${body}${page===0&&s.wageDebt?button('payDebt',t('PAY OVERDUE WAGES ','미지급 급여 지급 ')+money(s.wageDebt),{},`style="display:block;margin:10px auto;font-size:16px" ${s.money<s.wageDebt?'disabled':''}`):''}</div><div class="operations-feedback">${esc(g.message||t('Purchases are saved immediately.','구매 내역은 즉시 저장됩니다.'))}</div></section></div>`;
  }
  const pourIconShapes=Object.freeze({beer:'<path fill="#f6be54" d="M4 7h10v11H4z"/><path fill="#ffe4ac" d="M4 4h3V2h5v2h3v5h-3V7H4z"/><path fill="#efaa42" d="M7 9h2v7H7z"/><path fill="#ffe4ac" d="M14 8h4v2h1v4h-2v2h-3v-2h3v-4h-3z"/><path fill="#e78b33" d="M4 17h10v2H4z"/>',cocktail:'<path fill="#d8e5f1" d="M3 5h14v2h-2v2h-2v2h-2v5h4v2H5v-2h4v-5H7V9H5V7H3z"/><path fill="#fc8ca3" d="M6 7h8v1h-2v2H8V8H6z"/><path fill="#ffb77e" d="M14 2h4v1h1v3h-2V4h-3z"/>',food:'<path fill="#eea047" d="M2 9h16v1h1v2H1v-2h1z"/><path fill="#ffd78c" d="M2 13h16l-2 3H4zM7 17h6v2H7z"/><path fill="#ffebc1" d="M5 8V5h2V2h2v4H7v2zm6 0V5h2V2h2v4h-2v2z"/>',soft:'<path fill="#8de5d4" d="M5 7h11l-2 12H7z"/><path fill="#d4fbf5" d="M10 7l2-6h5v2h-4l-2 4z"/><path fill="#44b4ae" d="M7 11h7l-1 6H8z"/>'});
  const pourIconKind=item=>item.isFood||['set','main','half','side'].includes(item.group)?'food':['draft','bottle'].includes(item.group)?'beer':['zeroBeer','zeroCocktail'].includes(item.group)?'soft':'cocktail';
  function pourMarkup(){const p=g.pour;if(!p)return '';const item=g.menuEntry(p.item),dish=name(item),icon=pourIconKind(item);return `<section class="pour-ref bottom-service-dock" role="dialog" aria-modal="false" aria-label="${t('Prepare the order','주문 준비')}"><div class="pour-details"><div class="pour-head"><span class="pour-menu-badge" title="${esc(dish)}"><svg class="pour-menu-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false" data-pour-kind="${icon}">${pourIconShapes[icon]}</svg><span class="pour-menu-name">${esc(dish)}</span></span><b data-bind="pourClock"></b></div></div><div class="pour-controls"><div class="pour-line"><div class="pour-track" data-action="pourStop" role="button" tabindex="0" aria-label="${t('Stop pour','따르기 멈춤')}"><i class="pour-good" style="left:${p.target*100}%;width:${p.goodWidth*100}%"></i><i class="pour-perfect" style="left:${p.target*100}%;width:${p.perfectWidth*100}%"></i><i class="pour-cursor" data-pour-cursor aria-hidden="true" style="transform:translate3d(${p.marker*100}%,0,0)"></i></div>${button('pourStop',t('STOP','멈춤'),{},'class="pour-stop"')}</div></div></section>`;}
  function managerMarkup(manager,correction=false){
    if(!manager)return '';
    return `<aside class="pet-order-manager" data-mood="${manager.mood}" aria-label="${t('Pet Sounds floor manager','펫사운즈 홀 매니저')}"><img src="${esc(asset('manager/'+manager.mood+'.png'))}" width="84" height="84" alt="" draggable="false"><div class="pet-manager-copy"><small>${t('FLOOR MANAGER','\ud640 \ub9e4\ub2c8\uc800')}</small><span class="pet-manager-line">${esc(manager.line)}</span></div></aside>`;
  }
  const petOrderSets=new WeakMap();
  function getPetCorrection(order){
    return directVenue()&&order&&petCorrection?.order===order&&performance.now()<petCorrection.until?petCorrection:null;
  }
  function petCorrectionText(correction,manager){
    const requested=name(g.menuEntry(correction.requested));
    if(!manager)return t('Guest order: ',"\uc190\ub2d8 \uc8fc\ubb38: ")+requested;
    return correction.wasted?
      t('Oops, I made the wrong one. The guest ordered ',"\uc557, \uc798\ubabb \ub9cc\ub4e4\uc5c8\ub124. \uc190\ub2d8 \uc8fc\ubb38\uc740 ")+requested+t('.','!'):
      t('Oops! This guest ordered ',"\uc557, \uc774 \uc190\ub2d8 \uc8fc\ubb38\uc740 ")+requested+t('!',"\uc600\uc5b4!");
  }
  function venueOrderIcon(row){
    const rects=venueOrderIconRects(g.owner,row);
    if(!rects)return '';
    const body=rects.map(([color,x,y,w,h])=>`<rect fill="${color}" x="${x}" y="${y}" width="${w}" height="${h}"/>`).join('');
    return '<svg class="ff-menu-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">'+body+'</svg>';
  }
  function petOrderPreview(order){
    const all=g.activeMenu.filter(row=>g.menuEntry(row.index));
    const sample=()=>{
      const answer=order&&g.menuEntry(order.item);
      const unique=all.filter(row=>row.index!==answer?.index);
      const same=(a,b)=>['ko','en'].some(key=>a[key]&&a[key]===b[key]);
      const out=answer?[answer]:[];
      while(out.length<3&&unique.length){
        const item=unique.splice(Math.floor(Math.random()*unique.length),1)[0];
        if(!out.some(picked=>same(item,picked)))out.push(item);
      }
      for(let i=out.length-1;i>0;i--){const at=Math.floor(Math.random()*(i+1));[out[i],out[at]]=[out[at],out[i]];}
      return out;
    };
    if(order&&!petOrderSets.has(order))petOrderSets.set(order,sample());
    const choices=order?petOrderSets.get(order):sample();
    const correction=getPetCorrection(order);
    const manager=petOrderManager(g,true);
    const message=correction?petCorrectionText(correction,manager):'';
    const portrait=manager&&correction?{mood:'embarrassed',line:message}:manager;
    return `<section class="pet-three-preview${manager?' has-floor-manager':''}" id="order-dialog" role="dialog" aria-modal="false" aria-label="${t('Guest order','\uc190\ub2d8 \uc8fc\ubb38')}">${managerMarkup(portrait)}${!portrait&&correction?'<p class="pet-order-inline-hint">'+esc(message)+'</p>':''}<div class="pet-three-head"><span>${t('ORDER','\uc8fc\ubb38')}</span><strong>${order?esc(name(g.menuEntry(order.item))):t('No orders yet','\uc544\uc9c1 \uc8fc\ubb38\uc774 \uc5c6\uc5b4\uc694')}</strong>${button('ui:close','&#215;',{},'class="pet-three-x" aria-label="'+t('Close orders','\uc8fc\ubb38 \ub2eb\uae30')+'"')}</div><div class="pet-three-row">${choices.map(row=>button('menuItem',`<span>${venueOrderIcon(row)}${esc(name(row))}</span><b>${esc(money(row.price))}</b>`,{item:row.index,orderId:order?.id},(!order?'disabled ':'')+(correction?.item===row.index?'class="pet-order-wrong" data-pet-warning="'+correction.serial+'"':''))).join('')}</div></section>`;
  }
  function service(){const o=g.orders[0];if(o)announcedOrders.add(o);if(directVenue())return petOrderPreview(o);const manager=petOrderManager(g);return `<div class="order-dialog-shade bottom-service-dock"><section class="order-dialog bottom-order-dialog${g.owner===2?' pet-order-compact pet-order-detached':''}" id="order-dialog" role="dialog" aria-modal="false" aria-label="${t('Guest order','손님 주문')}"><div class="order-summary${manager?' with-pet-manager':''}">${managerMarkup(manager)}<span class="order-guest">${o?esc(o.name):t('Enjoy the show','공연을 즐겨 주세요')}</span><strong class="order-request">${o?esc(name(g.menuEntry(o.item))):t('No open orders','아직 주문이 없어요')}</strong><span class="order-patience" data-bind="frontPatience"></span></div><div class="order-dialog-actions">${g.owner===2?button('ui:petCatalog',t('MENU','메뉴 보기'),{},'class="pet-menu-open"'):''}${button('prepare',mobileSettlement.matches?t('PREPARE ORDER','\uc8fc\ubb38 \uc900\ube44'):t('PREPARE ORDER / E','주문 준비 / E'),{},o?'':'disabled')}${button('ui:close',t('RETURN TO VENUE','공연장 복귀'),{},'class="order-return"')}</div></section></div>`;}
  function petCatalog(){
    const options=PET_SOUNDS_MENU_GROUPS.map(group=>`<option value="${group.id}" ${group.id===ui.petMenuGroup?'selected':''}>${esc(t(group.en,group.ko))}</option>`).join('');
    const rows=g.activeMenu.filter(item=>item.group===ui.petMenuGroup).map(item=>`<li><span>${esc(name(item))}${item.noteKo?`<small>${esc(t(item.noteEn,item.noteKo))}</small>`:''}</span><strong>${esc(money(item.price))}</strong></li>`).join('');
    const half=ui.petMenuGroup==='half'?`<p>${t('For half & half, order each half separately.','반반 피자는 반판씩 별도 주문이에요.')}</p>`:'';
    return `<section class="pet-catalog bottom-service-dock" role="dialog" aria-modal="false" aria-label="${t('Pet Sounds menu','펫사운즈 메뉴')}"><div class="pet-catalog-top"><b>${t('PET SOUNDS MENU','펫사운즈 메뉴')}</b><select data-pet-menu-group aria-label="${t('Menu category','메뉴 분류')}">${options}</select>${button('ui:petCatalog',t('BACK','주문으로'),{},'class="pet-menu-back"')}</div><div class="pet-catalog-scroll"><ul>${rows}</ul>${half}</div></section>`;
  }
  function layoutBottomDock(){
    const dock=css.querySelector('.bottom-service-dock');
    host.classList.remove('compact-service-dock','preparing-service-dock');
    if(!dock||orientationBlocked)return;
    const box=host.getBoundingClientRect(),nav=hudRoot.querySelector('.venue-tools')?.getBoundingClientRect(),menu=hudRoot.querySelector('.menu-ready')?.getBoundingClientRect();
    if(!nav||!menu)return;
    let left=Math.max(8,nav.right-box.left+8),right=Math.min(box.width-8,menu.left-box.left-8);
    const compact=right-left<560;
    if(compact){left=8;right=box.width-8;}
    const width=Math.max(1,Math.min(840,right-left));
    const x=Math.max(left,Math.min(box.width/2-width/2,right-width)),bottom=Math.max(0,box.bottom-nav.bottom),pour=dock.classList.contains('pour-ref');
    const petCatalog=dock.classList.contains('pet-catalog');
    const managerOrder=!!dock.querySelector('.order-summary.with-pet-manager');
    const mobilePour=pour&&mobileSettlement.matches;
    let height=petCatalog?205:pour?(mobilePour?58:Math.max(108,menu.height)):managerOrder?108:88;
    if(petCatalog||compact&&pour){
      // Keep the full authored stage clear, including Freebird's front steps.
      const stageBottom={freebird:412,ff:400,original:395}[ownerVenue(g.owner).key]||395;
      const protectedBottom=world.venuePixelToScreenY(stageBottom);
      height=Math.max(mobilePour?48:1,Math.min(height,Math.floor(box.height-bottom-protectedBottom-4)));
    }
    dock.style.left=x+'px';dock.style.width=width+'px';dock.style.bottom=bottom+'px';dock.style.height=height+'px';
    dock.dataset.compact=String(compact);
    hudRoot.style.setProperty('--active-service-height',height+'px');
    host.classList.toggle('compact-service-dock',compact);host.classList.toggle('preparing-service-dock',pour);
  }
  function floorMarkup(){if(!g.playing&&!g.closing)return '';const r=g.reaction,f=g.floor,active=!!r?.activeKind,retry=r?.cooldown>0,show=(active||retry)&&!g.paused;let detail='';if(show){const cleanup=r.activeKind===1,stage=Math.min(2,r.activeStage||0),cue=[t('Offer water','물 안내'),t('Ask to leave','퇴점 요청'),t('Check & escort','출구 동행')][stage],narrative=!active?t('Your response is being checked. Any unfinished task will receive another reaction chance.','대응 결과를 확인하고 있습니다. 끝내지 못한 미션은 잠시 뒤 다시 도전할 수 있습니다.'):cleanup?t('Paper covers the floor after the show. Tap rapidly to help your employees keep cleaning!','공연 뒤 바닥에 종이가 남았어요. 빠르게 연타해 직원들의 청소를 도와주세요!'):[t('A guest has had too much. Tap rapidly to pause additional orders and offer water politely.','술에 취한 손님이 있어요. 빠르게 연타해 추가 주문을 잠시 멈추고 물을 정중히 안내하세요.'),t('Keep your voice calm. Tap rapidly to explain and politely ask the guest to leave.','차분하게 설명할 차례예요. 빠르게 연타해 손님께 정중하게 퇴점을 요청하세요.'),t('Check belongings. Tap rapidly to arrange an employee escort to the exit.','소지품을 확인할 차례예요. 빠르게 연타해 직원의 출입구 동행을 안내하세요.')][Math.min(2,stage)];detail=`<aside class="reaction-card ${active?(cleanup?'cleanup-mission':'guest-mission'):'waiting-mission'}"><div class="reaction-title"><span class="reaction-desktop">${active?(cleanup?t('SUDDEN CLEANUP!','돌발 청소 미션!'):t('GUEST ASSISTANCE!','돌발 손님 안내!')):t('NEXT RESPONSE SHORTLY','다음 대응 준비')}</span><span class="reaction-mobile">${active?(cleanup?t('Cleanup','청소 미션'):t('Guest aid','취객 안내')):t('Please wait','대응 대기')}</span></div><div class="reaction-clock" data-bind="reactionClock"></div><div class="reaction-narrative">${narrative}</div><div class="reaction-count"><span class="reaction-desktop" data-bind="reactionCount"></span><span class="reaction-mobile" data-bind="reactionNumeric"></span></div><div class="reaction-progress"><i data-width="reaction"></i></div>${button('quick', `<span class="reaction-line-label">${active?(cleanup?t('Floor cleanup','\ud640 \uccad\uc18c'):t('Guest aid','\ucde8\uac1d \uc548\ub0b4')):t('Please wait','\uc7a0\uc2dc \ub300\uae30')}</span>${active?(cleanup?'<strong class="reaction-line-count" data-bind="reactionLineCount"></strong>':`<strong class="reaction-line-count">${stage+1}/3</strong>`)+`<kbd class="reaction-line-key">${cleanup?'C':'F'}</kbd>`:''}<span class="reaction-mobile">${active?t('Tap fast','\uc5f0\ud0c0'):t('Wait','\ub300\uae30')}</span>`,{kind:r.activeKind},`class="reaction-press ${cleanup?'cleanup':''}" ${!active?'disabled':''}`)}${active&&!cleanup?`<div class="reaction-tap-meter"><progress data-guest-taps max="${Challenges.GuestPresses}" value="0" aria-label="${t('Taps for this step','\uc774 \ub2e8\uacc4 \uc5f0\ud0c0 \ud69f\uc218')}"></progress><span data-bind="guestTapCount" aria-hidden="true"></span></div>`:''}${active&&!cleanup?`<div class="reaction-stage reaction-mobile">${stage+1}/3 &middot; ${cue}</div>`:''}<div class="reaction-feedback" data-bind="reactionFeedback"></div></aside>`;}else if(ui.floorOpen&&!g.paused)detail=`<aside class="floor-status"><h2>${t('RANDOM FLOOR EVENTS','돌발 홀 미션 현황')}</h2><p>${t('Events occur on their own. The show and reaction clock keep running.','이벤트는 무작위로 발생합니다. 이 창에서도 공연과 미션 시간은 계속 흐릅니다.')}</p><div class="body" data-bind="floorDetails"></div>${button('ui:floorClose',t('CLOSE / THE SHOW CONTINUES','닫기 / 공연은 계속됩니다'))}</aside>`;return detail;}
  function rank(){const xp=g.journey.xp;return xp>=3000?t('HOUSE LEGEND','바의 전설'):xp>=1600?t('HEADLINER','최고의 스타'):xp>=850?t('CROWD FAVORITE','손님들의 인기 스타'):xp>=400?t('LOCAL HERO','동네의 영웅'):xp>=150?t('RISING STAR','떠오르는 스타'):t('OPENING ACT','새내기 바텐더');}
  function rebuild(){
    host.classList.toggle('show-closing',g.closing);
    host.classList.toggle('has-overlay-menu',ui.menu==='settings');
    const petScroll=css.querySelector('.pet-catalog-scroll')?.scrollTop||0;
    host.dataset.phase=g.phase;
    const orderDialogWasOpen=!!css.querySelector('#order-dialog');
    const active=document.activeElement;
    const petFocus=active?.closest?.('.pet-three-preview')&&css.contains(active);
    const focused=hudRoot.contains(active)||petFocus?active:null,focusAction=focused?.dataset.action,focusPayload=focused?.dataset.payload;
    for(const [tab,selector] of [['festival','.festival-actions'],['music','.track-list']]){const list=hudRoot.querySelector(selector);if(list)consoleScroll[tab]=list.scrollTop;}
    inlineVideo.sync({enabled:(g.playing||g.closing)&&!dartsActive,entries:showcaseEntries(),key:(g.playing||g.closing)?g.owner+':'+g.journey.day+':'+JSON.stringify(g.journey.showcaseSelection):null});
    hudRoot.innerHTML=hud();
    for(const [tab,selector] of [['festival','.festival-actions'],['music','.track-list']]){const list=hudRoot.querySelector(selector);if(list)list.scrollTop=consoleScroll[tab];}
    if(g.phase!=='lobby'){lobbyBirthdayStart=null;lobbyBirthdayOwner=-1;}
    ref.innerHTML=(g.phase==='lobby'?lobby():g.phase==='guide'?guide():g.phase==='results'?(mobileSettlement.matches?mobileResults():results()):'');
    css.innerHTML=(g.phase!=='planning'&&ui.menu==='service'?service():'')+floorMarkup()+(g.phase!=='planning'&&ui.menu==='operations'?operations():'')+(ui.menu==='settings'?settings():'')+(g.paused&&(g.playing||g.closing)&&!ui.menu&&!dartsActive?pause():'')+pourMarkup();
    if(g.phase==='planning')showcaseDesk.open();else showcaseDesk.close();
    if(css.querySelector('.pet-catalog-scroll'))css.querySelector('.pet-catalog-scroll').scrollTop=petScroll;
    resize();
    bindSettlementMotion();
    pourAnimation?.cancel();pourAnimation=null;
    pourCursor=css.querySelector('[data-pour-cursor]');syncPourMotion();
    viewMode.onHUDRendered();
    if(focusAction){const replacement=[...(petFocus?css:hudRoot).querySelectorAll('button[data-action]')].find(node=>node.dataset.action===focusAction&&node.dataset.payload===focusPayload);replacement?.focus({preventScroll:true});}
    if(ui.menu==='service'&&!orderDialogWasOpen&&!orientationBlocked)(css.querySelector('.pet-three-row button:not(:disabled)')||css.querySelector('.pet-three-x')||css.querySelector('.order-dialog-actions button[data-action="prepare"]:not(:disabled)')||css.querySelector('.order-dialog-actions button:not(:disabled)'))?.focus({preventScroll:true});
    dirty=false;
  }
  let nextHud=0,pourCursor=null,pourAnimation=null,pourMotion=null;
  const markerTransform=marker=>'translate3d('+(marker*100)+'%,0,0)';
  const timelineNow=()=>performance.now();
  const elapsedAt=(motion,now)=>motion.base+(motion.started==null?0:Math.max(0,now-motion.started)/1000);
  g.readPourElapsed=(p,stamp)=>{
    if(pourMotion?.pour!==p)return undefined;
    const now=timelineNow();
    const time=Number.isFinite(stamp)&&stamp>0&&stamp<=now?stamp:now;
    return elapsedAt(pourMotion,time);
  };
  function syncPourMotion(){
    const p=g.pour;
    if(!p){
      pourAnimation?.cancel();pourAnimation=null;pourMotion=null;
      return;
    }
    const running=g.playing&&!g.paused&&!orientationBlocked,now=timelineNow();
    if(pourMotion?.pour!==p)pourMotion={pour:p,base:p.elapsed,started:null};
    const m=pourMotion;
    if(running&&m.started==null)m.started=now;
    if(!running&&m.started!=null){
      m.base=elapsedAt(m,now);m.started=null;
      pourAnimation?.cancel();pourAnimation=null;
    }
    if(!pourCursor)return;
    if(running&&!pourAnimation&&typeof pourCursor.animate==='function'&&document.timeline?.currentTime!=null){
      const end=p.duration;
      const keys=[
        {offset:0,transform:markerTransform(POUR_START)},
        {offset:(1-POUR_START)/(POUR_SPEED*end),transform:markerTransform(1)},
        {offset:(2-POUR_START)/(POUR_SPEED*end),transform:markerTransform(0)},
        {offset:1,transform:markerTransform(pourMarkerAt(end))}
      ];
      pourAnimation=pourCursor.animate(keys,{duration:end*1000,easing:'linear',fill:'both'});
      pourAnimation.startTime=m.started-m.base*1000;
    }
    if(!pourAnimation)pourCursor.style.transform=markerTransform(pourMarkerAt(elapsedAt(m,now)));
  }
  function update(){nextHud=performance.now()+50;const s=g.state,j=g.journey,r=g.reaction,m=g.metrics(),progress=Floor.progress(g.floor),goals=g.goals(),targets=g.goalTargets(),front=g.orders[0];const values={orderCount:g.orders.length?t('ORDERS ','대기 ')+g.orders.length+t('','건'):t('NO ORDERS','주문 대기'),frontPatience:front?t('PATIENCE ','대기 시간 ')+Math.ceil(front.patience)+t('s','초'):'',cash:money(goldenBellWallet()),fans:s.fans.toLocaleString(),time:hour(s.clock),nightClock:clock(j.secondsLeft),score:j.score.toLocaleString(),combo:j.combo,rank:rank(),xp:j.xp.toLocaleString(),profit:money(j.inProgress?s.money-j.openingCash:j.resultProfit,true),nowPlaying:((music.blocked||music.failed)&&!j.musicPaused?t('TAP PLAY: ','\uc7ac\uc0dd\uc744 \ub20c\ub7ec\uc8fc\uc138\uc694: '):!music.awake||j.musicPaused?t('PAUSED: ','\uc77c\uc2dc\uc815\uc9c0: '):!music.playing?t('STARTING: ','\uc7ac\uc0dd \uc900\ube44: '):t('NOW PLAYING: ','재생 중: '))+name(catalog.playlists[s.playlist]),staffCaption:t('STAFF ','직원 ')+g.availableWorkers+t(' / HOUSE OPEN','명 / 영업 중'),staffTitle:t('Staff Management ','직원 관리 ')+g.availableWorkers,frontOrder:front?`${front.name} — ${name(g.menuEntry(front.item))}`:t('No open orders. Enjoy the set!','대기 중인 주문이 없어요. 공연을 즐겨 보세요!'),queue:g.orders.slice(1).map(o=>`${o.name}: ${name(g.menuEntry(o.item))}`).join(' / '),satisfactionPct:`(${percent(s.satisfaction)}%)`,performancePct:`(${percent(s.performance)}%)`,opsStatus:s.activeEvent>=0?`${name(catalog.events[s.activeEvent])} ${clock(s.eventRemaining)} | ${t('POURS','서빙')} ${s.pours-s.eventStartPours}/${catalog.events[s.activeEvent].target} | ${t('STAFF','직원')} ${g.availableWorkers}`:`${t('STAFF','직원')} ${g.availableWorkers} | ${t('FACILITIES','시설')} ${s.upgrades.reduce((n,v)=>n+v,0)}/9 | ${t('SAVED AUTOMATICALLY','자동 저장')}`,toast:g.message,pourClock:g.pour?g.pour.remaining.toFixed(1)+t('s','초'):'',reactionClock:((r?.activeKind?r.secondsLeft:r?.cooldown)||0).toFixed(1)+t('s','초'),reactionCount:r?.activeKind?t('QUICK TAPS ','빠르게 연타 ')+`${r.presses} / ${r.activeKind===1?10:8}`:t('WATCH FOR THE NEXT PROMPT','다음 안내가 뜨면 다시 도전하세요'),guestTapCount:r?.activeKind===Challenges.Guest?`${r.presses}/${Challenges.GuestPresses}`:'',reactionNumeric:r?.activeKind?`${r.presses} / ${r.activeKind===1?10:8}`:'',reactionLineCount:r?.activeKind===1?`${r.presses}/10`:'',reactionFeedback:r?.activeKind?t('Tap repeatedly or press the displayed key within the time limit.','제한 시간 안에 버튼을 여러 번 터치하거나 표시된 키를 반복해서 누르세요.'):g.message,floorSummary:r?.activeKind?t('RESPOND NOW / TAP QUICKLY','지금 대응 / 빠르게 연타'):Floor.remaining(g.floor)>0?t('PAPER LEFT ','남은 정리량 ')+Floor.remaining(g.floor):g.floor.guestActive?t('A GUEST NEEDS HELP','도움이 필요한 손님'):t('WATCH FOR RANDOM EVENTS','무작위 돌발 상황 대기')};
    if(m.audienceVersion===Audience.version&&g.playing)values.opsStatus=t('AUDIENCE ','관객 ')+g.festival.liveAttendance+'/'+Audience.capacity(g.owner)+' · '+values.opsStatus;
    const menuReady=hudRoot.querySelector('.menu-ready');if(menuReady)menuReady.disabled=!g.playing||g.paused||!!g.pour;
    const modeButton=hudRoot.querySelector('[data-view-mode]');if(modeButton)modeButton.disabled=!viewMode.viewing&&(!(g.playing||g.closing)||!!g.pour);
    const festival=g.festival||{},activeAction=Festival.actions.find(action=>action.id===festival.activeId),activeSeconds=Math.ceil(festival.remaining||0);
    values.festivalAudience=`${festival.liveAttendance||0} / ${festival.capacity||Audience.capacity(g.owner)}`;
    values.festivalOrders=`×${(1/(festival.orderMultiplier||1)).toFixed(2)}`;
    values.festivalFeedback=g.inspection?.active?t('INSPECTION · PLEASE WATCH THE SHOW QUIETLY','단속 중 · 잠시 공연을 지켜봐 주세요'):g.paused?t('PAUSED · RESUME TO RESPOND','일시정지 · 재개 후 호응을 유도하세요'):activeAction?`${name(activeAction)} · ${activeSeconds}${t('s remaining','초 남음')}`:festival.globalRemaining>0?t('CROWD RESPONDING · ','관객 반응 중 · ')+Math.ceil(festival.globalRemaining)+t('s','초'):t('PICK A MOVE','동작을 선택해 공연의 열기를 올리세요');
    values.festivalCocktails=t('Cocktail demand +','칵테일 수요 +')+Math.round((festival.cocktailBoost||0)*100)+'% · '+t('Hype ','현장 열기 ')+Math.round((festival.hype||0)*100)+'%';
    const ordinaryEligible=festival.canAct&&g.canFestivalParticipate('horns');
    for(const node of host.querySelectorAll('[data-festival-action]')){
      const id=node.dataset.festivalAction,active=festival.activeId===id,cooldown=Math.ceil(festival.cooldowns?.[id]||0);
      const lock=g.festivalUnlock(id),eligible=ordinaryEligible&&(!['skank','slam','train','wall','surf'].includes(id)||g.canFestivalParticipate(id)),inspection=!!g.inspection?.active;
      const neededRate=s.performance<lock.performance,neededTime=180-j.secondsLeft<lock.elapsed;
      const rate=lock.performance*100+'%',time=clock(lock.elapsed);
      const details=[neededRate?t('Response '+rate,'\ud638\uc751\ub3c4 '+rate):'',neededTime?t('Show '+time,'\uacf5\uc5f0 '+time):''].filter(Boolean).join(' / ');
      node.disabled=!inspection&&(!lock.unlocked||!eligible||cooldown>0);
      node.classList.toggle('is-inspection',inspection);node.classList.toggle('is-active',active);
      node.classList.toggle('is-locked',!lock.unlocked);
      node.setAttribute('aria-pressed',String(active));
      const hint=t('Unlock: ','\ud574\uae08: ')+details;
      node.title=!lock.unlocked&&details?hint:name(Festival.actions.find(a=>a.id===id));
      node.setAttribute('aria-label',name(Festival.actions.find(a=>a.id===id))+(!lock.unlocked&&details?' - '+hint:''));
      const status=node.querySelector('[data-festival-cooldown]');
      if(status)status.textContent=inspection?t('INSPECTION','\ub2e8\uc18d \uc911'):active?t('LIVE','\uc9c4\ud589 \uc911'):!lock.unlocked?(neededRate?rate:neededTime?time:t('LOCKED','\uc7a0\uae40')):cooldown>0?cooldown+t('s','\ucd08'):!eligible?t('WAIT','\ub300\uae30'):t('READY','\uc900\ube44');
    }
    if(g.closing){const show=j.afterShow;values.opsStatus=show?.departureStarted?t('BAND & AUDIENCE EXITING','\ubc34\ub4dc\u00b7\uad00\uac1d \ud1f4\uc7a5 \uc911')+' \u00b7 '+[...(show.members||[]),...(show.audience||[])].filter(a=>a.phase!=='gone').length+t(' remaining','\uba85'):t('THE BAND IS GREETING THE AUDIENCE','\uacf5\uc5f0 \uc778\uc0ac \ub9c8\ubb34\ub9ac \uc911');}
    values.floorDetails=[t('RANDOM STAGE EFFECTS','무작위 공연 퍼포먼스'),`${t('Confetti','꽃가루')} ${g.floor.confettiThrows} / ${t('Tissue','휴지')} ${g.floor.tissueThrows}`,'',t('EMPLOYEE CLEANUP','직원 청소'),`${t('Paper left','남은 정리량')} ${Floor.remaining(g.floor)} / ${Math.round(progress*100)}%`,`${t('Assigned','배치')} ${g.floor.cleanupWorkers} / ${t('Arrived','현장 도착')} ${g.cleanupReadyWorkers}`,'',t('COURTEOUS GUEST EXIT','정중한 손님 퇴점 안내'),g.floor.guestComplete?(g.guestExitFinished?t('Courteous exit complete.','정중한 퇴점 안내 완료'):t('An employee is accompanying the guest and returning.','직원이 손님과 동행한 뒤 복귀하고 있습니다.')):g.floor.guestActive?t('Assistance stage ','손님 안내 ')+(g.floor.guestStep+1)+'/3':t('No assistance request yet.','아직 안내 요청이 없습니다.')].join('\n');
    goals.forEach((value,i)=>values['goal'+i]=(value>=targets[i]?t('DONE','완료'):(i+1)+'.')+' '+[t('SERVE ORDERS','주문 제공'),(g.owner!==1?accurateOrders():t('MANUAL PERFECTS','직접 따르기 퍼펙트')),t('BEST COMBO','최고 콤보')][i]+` ${value}/${targets[i]}`);
    if(g.playing&&j.campaignSecondSet&&j.secondsLeft>84&&j.booking?.showId==='double'){
      const speaker=j.booking.secondSetIntro||Encore.effect(j.booking)?.speaker;
      if(speaker==='freewill')values.toast=t('Freewill: Please welcome JulyWantsMore to the stage!','프리윌: 다음 무대는 줄라이원츠모어입니다. 큰 박수 부탁드려요!');
      else if(speaker==='owner')values.toast=t('Jaiden: That was Freewill! Now give it up for JulyWantsMore.','제이든: 지금까지 프리윌이었습니다! 이어서 줄라이원츠모어를 큰 박수로 맞아주세요.');
    }
    for(const node of host.querySelectorAll('[data-bind]')){const val=String(values[node.dataset.bind]??'');if(node.textContent!==val)node.textContent=val;if(node.dataset.bind==='toast')node.hidden=!val;if(node.dataset.bind==='reactionClock')node.classList.toggle('urgent',!!r?.activeKind&&r.secondsLeft<=2);}
    const guestTaps=host.querySelector('[data-guest-taps]');
    if(guestTaps&&r?.activeKind===Challenges.Guest&&guestTaps.value!==r.presses)guestTaps.value=r.presses;
    const widths={fever:j.feverSeconds>0?j.feverSeconds/12:j.feverCharge,satisfaction:s.satisfaction,performance:s.performance,reaction:r?.activeKind?r.presses/(r.activeKind===1?10:8):0,festivalProgress:festival.activeId?(festival.remaining||0)/(festival.duration||1):festival.hype||0};goals.forEach((v,i)=>widths['goal'+i]=Math.min(1,v/targets[i]));for(const node of host.querySelectorAll('[data-width]'))node.style.width=Math.max(0,Math.min(1,widths[node.dataset.width]||0))*100+'%';
    const map=host.querySelector('#mini-map');if(map)world.renderOverview(map.getContext('2d'),worldState());
  }
  function toggleViewMode(){
    if(viewMode.transitioning)return;
    if(viewMode.viewing){
      if(ui.menu==='settings')closeMenu();
      g.setViewServiceActive(false);
      g.setViewClosingActive(false);
      const returnTab=viewReturnTab||'festival';
      void viewMode.setViewing(false).then(completed=>{
        if(completed&&!viewMode.viewing){g.setViewServiceActive(false);g.setViewClosingActive(false);ui.liveTab=returnTab;viewReturnTab=null;dirty=true;}
      });
      return;
    }
    if(!(g.playing||g.closing)||g.pour)return;
    if(ui.menu)closeMenu();
    ui.floorOpen=false;
    viewReturnTab=ui.liveTab;
    ui.liveTab='music';
    // Build the real playlist first, then animate its surrounding UI only.
    rebuild();update();lastKey=structure();
    void viewMode.setViewing(true);
    g.setViewServiceActive(true);
    g.setViewClosingActive(g.closing);
    void playStats.refresh();
  }
  function uiAction(action,p){
    switch(action){
    case'viewMode':toggleViewMode();return;
    case'darts':openDarts();return;
    case'quests':ui.questsOpen=!ui.questsOpen;break;
    case'liveTab':ui.liveTab=p.tab==='music'?'music':'festival';if(ui.liveTab==='music')void playStats.refresh();dirty=true;break;
      case'musicPrevious':stepMusic(-1);break;
      case'musicNext':stepMusic(1);break;
      case'musicToggle':toggleMusic();break;
      case'mode':ui.mode=p.challenge;break;
      case'settings':openMenu('settings');break;
      case'settlementDetails':
        if(g.phase==='results'&&mobileSettlement.matches){const s=settlementState();s.details=!s.details;settlementFocus=true;}
        break;
      case'petCatalog':if(g.owner===2&&ui.menu==='service'&&g.playing){ui.petMenuOpen=!ui.petMenuOpen;}break;
      case'close':closeMenu();break;
      case'service':observation.close();if(g.playing&&!g.pour&&(!g.paused||ui.menu==='service')){if(g._inputGuard>0)ui.pendingService=true;else openMenu('service');}break;
      case'fullscreen':document.getElementById('fullscreen-button')?.click();break;
      case'holdPause':
        closeMenu(false);
        if(viewMode.viewing){
          const returnTab=viewReturnTab||'festival';
          void viewMode.setViewing(false).then(completed=>{
            if(completed&&!viewMode.viewing){g.setViewServiceActive(false);g.setViewClosingActive(false);ui.liveTab=returnTab;viewReturnTab=null;run('pause',{reason:'manual'});}
          });
        }else run('pause',{reason:'manual'});
        break;
      case'staff':ui.opPage=0;if(g.playing||g.phase==='planning')openMenu('operations');break;
      case'upgrades':ui.opPage=1;if(g.playing||g.phase==='planning')openMenu('operations');break;
      case'events':ui.opPage=2;if(g.playing||g.phase==='planning')openMenu('operations');break;
      case'guests':ui.opPage=3;if(g.playing||g.phase==='planning')openMenu('operations');break;
      case'opPage':ui.opPage=p.index;break;
      case'language':run('language',{language:g.language==='en'?'ko':'en'});break;

      case'showcase':if(g.phase==='planning')showcaseDesk.open();break;
      case'floor':if(ui.menu)closeMenu();if(!g.paused)ui.floorOpen=!ui.floorOpen;break;
      case'floorClose':ui.floorOpen=false;break;
    }
    dirty=true;
  }
  const savePanel=document.createElement('aside');
  savePanel.className='simbar-save-status';savePanel.hidden=true;savePanel.setAttribute('role','status');
  host.append(savePanel);
  let lastSaveStatus;
  function renderSaveStatus(){
    const key=[g.language,g.saveIssue,!!g._savingLobby].join('/');
    if(key===lastSaveStatus)return;
    lastSaveStatus=key;
    savePanel.hidden=!g.saveIssue&&!g._savingLobby;
    if(savePanel.hidden){savePanel.replaceChildren();return;}
    const conflict=g.saveIssue==='conflict';
    const message=g._savingLobby?t('Saving...','\uc800\uc7a5 \uc911...'):
      conflict?t('Another tab saved newer progress. This tab cannot overwrite it. Download this session before reloading.','\ub2e4\ub978 \ud0ed\uc5d0 \ub354 \ucd5c\uc2e0 \uc800\uc7a5\uc774 \uc788\uc5b4 \ub36e\uc5b4\uc4f0\uc9c0 \uc54a\uc558\uc5b4\uc694. \uc0c8\ub85c\uace0\uce68 \uc804\uc5d0 \uc774 \ud0ed\uc758 \uc9c4\ud589 \ub0b4\uc6a9\uc744 \ub0b4\ub824\ubc1b\uc744 \uc218 \uc788\uc5b4\uc694.'):
      t('Save failed. Keep this tab open and retry or download your progress.','\uc800\uc7a5\ud558\uc9c0 \ubabb\ud588\uc5b4\uc694. \uc774 \ud0ed\uc744 \ub2eb\uc9c0 \ub9d0\uace0 \ub2e4\uc2dc \uc800\uc7a5\ud558\uac70\ub098 \uc9c4\ud589 \ub0b4\uc6a9\uc744 \ub0b4\ub824\ubc1b\uc73c\uc138\uc694.');
    savePanel.innerHTML='<span>'+message+'</span>'+(g._savingLobby?'':(conflict?'':'<button type="button" data-save-retry>'+t('Retry save','\ub2e4\uc2dc \uc800\uc7a5')+'</button>')+
      '<button type="button" data-save-download>'+t('Download save','\uc800\uc7a5 \ud30c\uc77c \ub0b4\ub824\ubc1b\uae30')+'</button>');
  }
  savePanel.addEventListener('click',event=>{
    if(event.target.closest('[data-save-retry]'))void g.save().then(renderSaveStatus);
    if(event.target.closest('[data-save-download]')){
      const url=URL.createObjectURL(new Blob([g.exportSave()],{type:'application/json'}));
      const link=document.createElement('a');link.href=url;link.download='simbar-save.json';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
  });
  function handleAction(action,p={},source=null){if(g._savingLobby)return;if(dartsActive||action==='launch'||orientationBlocked&&action!=='ui:fullscreen')return;if((viewMode.viewing||viewMode.transitioning)&&!['ui:viewMode','ui:musicPrevious','ui:musicNext','ui:musicToggle','playlist','ui:fullscreen','ui:settings'].includes(action)&&!(ui.menu==='settings'&&['ui:close','language','ui:holdPause'].includes(action))&&!(action==='ui:liveTab'&&p.tab==='music'))return;if(action==='lobby'&&g.progressStore){
    void g.act('lobby').then(result=>{if(result.success){ui.menu=null;clearActionPresentation();}dirty=true;renderSaveStatus();});
    renderSaveStatus();return;
  }if(directVenue()&&action==='menuItem'){
    if(ui.menu!=='service'||!source)return;
    const anchor=source.getBoundingClientRect();
    const order=g.orders[0],result=run(action,p);
    if(!result.success&&result.code==='wrong_item'&&order&&g.orders[0]===order){
      const stamp=performance.now();
      petCorrection={order,item:result.item,requested:result.requested,wasted:result.wasted,until:stamp+(result.wasted?3600:2600),serial:Math.round(stamp)};
      petOrderAnnouncement.textContent=petCorrectionText(petCorrection,petOrderManager(g,true))+
        (result.loss>0?' '+t('Costs ',"\ucc28\uac10 ")+money(result.loss):'');
      if(result.wasted)showPetWaste(result.item,result.loss);
    }
    if(result.success){
      petCorrection=null;
      petOrderAnnouncement.textContent='';
      resetPetCashSession();
      if(result.income>0){petCashSales++;petCashFlight(anchor);}
      closeMenu();
      hudRoot.querySelector('.menu-ready')?.focus({preventScroll:true});
    }
  }else if(action.startsWith('ui:'))uiAction(action.slice(3),p);else{if(['menuItem','prepare'].includes(action)&&ui.menu==='service')closeMenu();if(['lobby','next','retry','start','continue','resume'].includes(action))ui.menu=null;const result=run(action,p);if(action==='menuItem'&&!result.success&&result.code==='wrong_item')ui.pendingService=true;if(action==='playlist'&&allowedTracks().includes(p.index)){run('musicState',{paused:false});music.select();}}if(g.phase!=='planning')dayDeskMusic.stop();if(!['ui:viewMode','ui:darts','festival'].includes(action))wakeAudio();warmRelevantPatrons();}
  const clickHandler=e=>{
    const video=e.target.closest('[data-inline-video]');
    if(video&&host.contains(video)&&!orientationBlocked&&!dartsActive){e.preventDefault();inlineVideo.select(video.dataset.inlineVideo);return;}
    const b=e.target.closest('[data-action]'),trusted=e.isTrusted;
    if(!b||!host.contains(b)||b.disabled){
      if(trusted&&dayDeskMusic.usesMedia&&g.phase==='planning')syncDayDeskMusic(true);
      return;
    }
    const mayWake=trusted&&!['ui:musicToggle','festival'].includes(b.dataset.action);
    const before=g.phase;
    if(mayWake&&!dayDeskMusic.usesMedia)wakeSettlementSound();
    handleAction(b.dataset.action,b.dataset.action==='pourStop'?{stamp:e.timeStamp}:JSON.parse(b.dataset.payload||'{}'),b);
    if(trusted){
      // Reset previous external audition only on entering a fresh planning room.
      if(dayDeskMusic.usesMedia&&before!=='planning'&&g.phase==='planning'&&showcaseDesk.externalAudio)showcaseDesk.reset();
      syncDayDeskMusic(true);
      if(mayWake&&dayDeskMusic.usesMedia&&['playing','closing','guide','results'].includes(g.phase))wakeSettlementSound();
    }
  };
  const changeHandler=e=>{if(orientationBlocked)return;if(e.target.matches('[data-pet-menu-group]')){if(PET_SOUNDS_MENU_GROUPS.some(group=>group.id===e.target.value)){ui.petMenuGroup=e.target.value;const list=css.querySelector('.pet-catalog-scroll');if(list)list.scrollTop=0;dirty=true;}return;}};
  const keyHandler=e=>{if(dartsActive){if(!orientationBlocked&&dartsController?.handleKey(e))return;if(!orientationBlocked&&!dartsController&&e.key==='Escape')finishDarts();return;}if(orientationBlocked||showcaseDesk.active||viewMode.transitioning)return;if(viewMode.viewing){if(ui.menu==='settings'&&e.key==='Escape'&&!e.repeat){e.preventDefault();closeMenu();}return;}if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))return;const key=e.key.toLowerCase();
  if(directVenue()&&key===' '&&e.target.closest?.('.pet-three-preview button'))return;
  if(directVenue()&&/^[1-6]$/.test(key)){
    if(ui.menu==='service'){
      e.preventDefault();
      css.querySelectorAll('.pet-three-row button')[+key-1]?.click();
    }
    return;
  }
  if(directVenue()&&key==='e'){e.preventDefault();if(ui.menu==='service')return;uiAction('service',{});return;}
  if(key==='enter'&&e.target.matches?.('.pour-track')){e.preventDefault();handleAction('pourStop',{stamp:e.timeStamp});return;}if(key===' '&&e.target.closest?.('[data-settlement-view] button'))return;if([' ','p','m','h','e','c','f','1','2','3','4','5','6','escape'].includes(key))e.preventDefault();if(key==='c'||key==='f')handleAction('quick',{kind:key==='c'?1:2});else if(key===' '){if(g.pour)handleAction('pourStop',{stamp:e.timeStamp});}else if(/^[1-6]$/.test(key))handleAction('menuItem',{item:+key-1});else if(key==='e')handleAction('prepare');else if(key==='m')uiAction('service',{});else if(key==='h')uiAction('floor',{});else if(key==='p'||key==='escape'){if(ui.menu){const service=ui.menu==='service';closeMenu();if(service&&key==='p')handleAction('pause');}else if(ui.floorOpen){ui.floorOpen=false;dirty=true;}else if(g.phase==='guide')handleAction('lobby');else handleAction(g.paused?'resume':'pause');}};
  function wakeAudio(){
    if(orientationBlocked||showcaseLineup().length){music.suspend();return;}
    if(!['playing','closing','guide','results'].includes(g.phase)){
      music.suspend();
      return;
    }
    music.wake();music.sync();music.resumeContext();requestAlbum();
  }
  function toggleMusic(){run('musicState',{paused:music.awake&&!music.blocked&&!music.failed?!g.journey.musicPaused:false});music.wake();music.sync();music.resumeContext();requestAlbum(true);}
  function stepMusic(direction){const tracks=allowedTracks(),at=tracks.indexOf(g.state.playlist);selectMusic(tracks[(Math.max(0,at)+direction+tracks.length)%tracks.length]);}
  function selectMusic(index){if(!allowedTracks().includes(index))return;run('musicState',{paused:false});run('playlist',{index});music.select();requestAlbum(true);}
  function maybeOrderPopup(){
    if(directVenue())return;
    if(orientationBlocked||viewMode.viewing||viewMode.transitioning||!g.playing||g.paused||g.pour||ui.menu||g.inspection.active||g._inputGuard>0)return;
    const front=g.orders[0];
    if(ui.pendingService||front&&!announcedOrders.has(front)){ui.pendingService=false;openMenu('service');}
  }
  function syncMusic(){if(!dartsActive&&!orientationBlocked&&!showcaseLineup().length&&['playing','closing','guide','results'].includes(g.phase)){music.sync();music.resumeContext();requestAlbum();}else music.suspend();}
  const structure=()=>{const j=g.journey,p=j.booking,r=g.reaction;return JSON.stringify([g.phase,g.language,g.owner,g.paused,ui,j.guideStep,p?.deskVersion,p?.freewillSelected,p?.deskDoneMask,p?.showId,p?.ticketTier,p?.promotions,p?.campaignStage,p?.soundcheckMinutes,p?.entranceMusicChoice,p?.secondSetIntro,p?.encoreSeed,p?.encoreChoice,ui.menu==='service'&&!ui.petMenuOpen?petOrderManager(g,true)?.mood:null,ui.menu==='service'?getPetCorrection(g.orders[0])?.serial:null,j.completedNights,g.state.playlist,g.orders[0]?.id,g.orders[0]?.item,p?.venue,j.ffSafetyResolved,j.goldenBell?.seen,g.phase==='planning'?g.state.money:ui.menu==='operations'?g.state.money:0,g.state.staff,g.state.upgrades,g.state.activeEvent,g.state.wageDebt>0,!!g.pour,g.pour?.item,r?.activeKind,r?.activeStage,r?.cooldown>0,g.guestExitFinished,j.musicPaused,j.afterShow?.departureStarted,currentShowcaseBand()]);};
  // Focus changes do not pause the venue or its music. Hidden tabs use a timer
  // for the same game rules, while visible windows keep smooth canvas frames.
  const frame=(now,dt,{hidden})=>{if(stopped)return;if(g.pour)syncPourMotion();g.setMusicPlaybackActive(music.playing);g.setViewServiceActive(viewMode.viewing&&g.playing);g.setViewClosingActive(viewMode.viewing&&g.closing);if(!orientationBlocked)g.tick(dt);if(!g.playing||g.paused||dartsActive||orientationBlocked||g.inspection.freezePerformers||!g.journey.festival.activeId)clearActionPresentation();warmRelevantPatrons();syncMusic();syncDayDeskMusic();if(previousPhase!==g.phase){if(g.phase==='playing'&&g.journey.showcaseSelection?.scheduled&&previousPhase!=='playing')ui.liveTab='music';if(dartsActive&&!g.playing){dartsController?.close();finishDarts(false);}if(g.phase==='results'&&['playing','closing','guide'].includes(previousPhase))freshSettlement=settlementKey();if(g.phase==='planning'){showcaseDesk.reset();}else showcaseDesk.close();if(!['playing','closing'].includes(g.phase)){viewMode.reset();g.setViewServiceActive(false);g.setViewClosingActive(false);viewReturnTab=null;}ui.menu=null;ui.floorOpen=false;previousPhase=g.phase;dirty=true;}maybeOrderPopup();const key=structure();if((dirty||key!==lastKey)&&!viewMode.transitioning){rebuild();lastKey=key;nextHud=0;}if(!hidden&&now>=nextHud)update();if(settlementNodes)syncSettlementMotion();observation.sync(hidden||orientationBlocked||dartsActive||viewMode.viewing||viewMode.transitioning||
    (ui.menu!==null&&ui.menu!=='service')||ui.floorOpen||!!g.reaction?.activeKind||g.inspection.freezePerformers);
    if(!hidden){
      world.render(now,worldState());observation.capture(now);
      const bell=!orientationBlocked&&!dartsActive&&!g.paused&&!ui.menu&&(g.playing||g.closing)?g.goldenBellPresentation:null;
      goldenBellVisual.draw(bell,bell?.age||0);maybeGoldenBellSound(bell);
    }};
  const observation=createFFObservation({host,canvas,g,project:a=>world.worldToScreen(a.x,a.z,(a.y||0)+.7),
    onOpen:()=>{if(ui.menu==='service')closeMenu();ui.floorOpen=false;dirty=true;},
    dispatch:()=>run('ffDispatch').success});
  const gameLoop=createBackgroundLoop({onframe:frame,onresume:()=>{const box=host.getBoundingClientRect();if(box.width>0&&box.height>0)resize();dirty=true;nextHud=0;}});
  host.addEventListener('click',clickHandler);host.addEventListener('change',changeHandler);document.addEventListener('keydown',keyHandler);const observer=new ResizeObserver(resize);observer.observe(host);g.onchange=renderSaveStatus;renderSaveStatus();
  const statsResume=()=>playStats.resume(),statsVisibility=()=>{syncDayDeskMusic();if(!document.hidden)statsResume();};
  window.addEventListener('online',statsResume);document.addEventListener('visibilitychange',statsVisibility);
  const statsRefreshTimer=setInterval(()=>{if(!document.hidden&&ui.liveTab==='music')void playStats.refresh();},60000);
  playStats.resume();
  rebuild();update();world.render(0,worldState());gameLoop.start();
  // The first frame was drawn above. Animation scheduling must not block startup.

  const result={g,world,canvas,albumArt,viewMode,root:host,get orientationBlocked(){return orientationBlocked;},destroy(){stopped=true;inlineVideo.destroy();goldenBellVisual.destroy();observation.destroy();dartsController?.destroy?.();finishDarts(false);dayDeskMusic.destroy();mobileSettlement.removeEventListener('change',settlementMediaChanged);if(settlementAudio&&settlementAudio.state!=='closed')void settlementAudio.close().catch(()=>{});gameLoop.destroy();observer.disconnect();host.removeEventListener('click',clickHandler);host.removeEventListener('change',changeHandler);document.removeEventListener('keydown',keyHandler);g.setViewServiceActive(false);g.setViewClosingActive(false);viewMode.destroy();clearActionPresentation();actionImpact.destroy();music.destroy();playStats.destroy();clearInterval(statsRefreshTimer);window.removeEventListener('online',statsResume);document.removeEventListener('visibilitychange',statsVisibility);albumArt.destroy();g.save({onlyDirty:true});world.destroy?.();host.remove();}};
  window.simbarGame=g;
  return result;
}
