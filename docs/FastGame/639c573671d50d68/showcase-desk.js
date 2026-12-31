import {mountInstagramPoster} from './instagram-poster.js';
import {SHOWCASE_BANDS,SHOWCASE_LIMIT,showcaseBand,normalizeShowcaseSelection,scheduledSelection} from './showcase.js';
import {fetchLineupPage,fetchLineupResults} from './lineup-catalog.js';
import {lineupGenres,genreArtists,genreEvidence,hasLineupGenres} from './lineup-genre-snapshot.js';
import {lineupVideoLinks} from './lineup-video-snapshot.js';

import {scheduledEvents} from './scheduled-events.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const initial='\u3131\u3132\u3134\u3137\u3138\u3139\u3141\u3142\u3143\u3145\u3146\u3147\u3148\u3149\u314a\u314b\u314c\u314d\u314e';
const key=value=>String(value).normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}\s]/gu,'').replace(/[\u1100-\u1112]/g,c=>initial[c.charCodeAt(0)-0x1100]);
const initials=value=>Array.from(key(value),c=>{const a=c.charCodeAt(0)-0xac00;return a>=0&&a<11172?initial[Math.floor(a/588)]:c;}).join('');
const owners=[
  ['FREEBIRD','Jessy','\uc81c\uc2dc','jessy','owner-female.png','Start with a singer-songwriter. For the closer, find an alternative rock band with a rough guitar sound.','\uc2f1\uc5b4\uc1a1\ub77c\uc774\ud130 \ud55c \ud300\ubd80\ud130 \ucc3e\uc544\ubd10. \uc5bc\ud130\ub108\ud2f0\ube0c \ub77d\uc740 \ubc34\ub4dc \uc0ac\uc6b4\ub4dc\uac00 \uac70\uce5c \ucabd\uc73c\ub85c.'],
  ['CLUB FF','Edison','\uc5d0\ub514\uc2a8','edison','owner-ff.png','Listen to the metal picks first. For hardcore, pick a band whose drummer can drive the whole stage.','\uba54\ud0c8 \ud6c4\ubcf4\ubd80\ud130 \ub4e4\uc5b4\ubd10. \ud558\ub4dc\ucf54\uc5b4\ub294 \ub4dc\ub7fc\uc774 \ubb34\ub300\ub97c \ub04c\uace0 \uac00\ub294 \ud300\uc73c\ub85c.'],
  ['PET SOUNDS','Jaiden','\uc81c\uc774\ub4e0','jaiden','owner-pet.png','Pick one pop act and one jazz act. I want the voices and instruments to fit together.','\ud31d \ud55c \ud300, \uc7ac\uc988 \ud55c \ud300\ubd80\ud130 \uace8\ub77c\ubcf4\uc790. \ubaa9\uc18c\ub9ac\uc640 \uc545\uae30 \uc18c\ub9ac\uac00 \uc798 \uc5b4\uc6b8\ub9ac\uba74 \uc88b\uaca0\uc5b4.']
];
const genres=lineupGenres;
const quickGenres=['all','metal','rock','punk','pop','electronic','jazz','folk','soul','hiphop','blues','unknown'];
const genreName=(id,t)=>{const row=genres.find(r=>r[0]===id);return row?t(row[1],row[2]):'';};
const genreFor=q=>genres.slice(1).find(row=>[row[1],row[2],...(row[3]||[])].some(v=>key(v)===key(q)))?.[0];
const genreOf=band=>band.genre||'unknown';
export const isAppleMobile=()=>/iPhone|iPod|iPad/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
export const scheduleDateKST=(now=Date.now())=>new Date(Number(now)+9*60*60*1000).toISOString().slice(0,10);
export function isUpcomingEvent(event,now=Date.now()){
  // Official end, or a private conservative expiry if no end was announced.
  const end=Date.parse(event?.expiresAt||'');
  if(Number.isFinite(end))return Number(now)<end;
  const day=Date.parse(String(event?.date||'')+'T06:00:00+09:00');
  return Number.isFinite(day)&&Number(now)<day+86400000;
}


/* Birthday decoration from the approved Cherry Aftershow design. */
export function edisonConfetti(){
  const colors=['#a82d50','#e24b78','#f18a9e','#ffe1ad','#b77a48','#f8b977'];
  let seed=721;
  const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const parts=[];
  for(let side=0;side<2;side++){
    for(let i=0;i<37;i++){
      const color=colors[i%colors.length],w=3+Math.round(rand()*5),h=5+Math.round(rand()*7);
      const x=(side?530:108)+Math.round((rand()-.5)*22),y=(side?173:156)+Math.round((rand()-.5)*15);
      const dx=Math.round((rand()-.5)*158),dy=-Math.round(42+rand()*113);
      const endX=dx+Math.round((rand()-.5)*44),endY=Math.round(126+rand()*95);
      const spin=Math.round((rand()>.5?1:-1)*(280+rand()*520));
      const delay=(1.05+(i%3)*.13+rand()*.2).toFixed(2),duration=(2.55+rand()*1.6).toFixed(2);
      const shape=i%4===0?'<path d="M0 0 Q'+w+' '+Math.round(h/2)+' 0 '+h+'" fill="none" stroke="'+color+'" stroke-width="2.5" stroke-linecap="square"/>':'<path d="M0 0 L'+w+' 1 L'+Math.max(1,w-2)+' '+h+' L0 '+Math.max(1,h-2)+' Z" fill="'+color+'"/>';
      parts.push('<g transform="translate('+x+' '+y+')"><g class="edison-confetti-piece" style="--dx:'+dx+'px;--dy:'+dy+'px;--end-x:'+endX+'px;--end-y:'+endY+'px;--spin:'+spin+'deg;--delay:'+delay+'s;--duration:'+duration+'s">'+shape+'</g></g>');
    }
  }
  return '<svg class="edison-birthday-confetti" viewBox="0 0 640 360" aria-hidden="true" focusable="false">'+parts.join('')+'</svg>';
}
function planningRoomArtwork(art,asset,label,birthdayAnimation){
  const base='<img class="monitor-office-art" src="'+esc(asset('office/desk-'+art+'.png'))+'" alt="'+esc(label)+'">';
  if(art!=='edison')return base;
  return '<div class="edison-birthday-scene">'+base+
    '<img class="edison-birthday-overlay" src="'+esc(asset('office/edison-birthday-overlay.png'))+'" alt="HAPPY BIRTHDAY, EDISON" draggable="false">'+
    '<span class="edison-birthday-candle" aria-hidden="true"></span>'+(birthdayAnimation?edisonConfetti():'')+'</div>';
}

export function createShowcaseDesk({host,t,asset,owner,canLaunch,canUseLineupDefaults,hidePreparation,launch,booking,info}){
  const dialog=document.createElement('section');
  dialog.hidden=true;
  dialog.className='showcase-dialog showcase-monitor showcase-room';
  host.append(dialog);
  const apple=isAppleMobile(),mobile=apple||navigator.userAgentData?.platform==='Android'||/\bAndroid\b/i.test(navigator.userAgent);
  let tab='lineup',scheduleId='',importedSchedule=null,locale='',ownerAt=-1,bookingSignature='',operationSignature='';
  let selected=[],genre='all',query='',prepared=null,externalAudio=false,revision=0,showSearchLinks=false;
  let lastReady=null,lastPanel=null;
  let birthdayShown=false;
  const picked=new Map();
  const directoryCount=8234,pageSize=20,alphabeticalCursorBase=1_000_000;
  const browsing=()=>!query.trim()&&genre==='all';
  const activeFilter=()=>genreFor(query)||genre;
  const genreBrowse=()=>!['all','unknown'].includes(activeFilter());
  const paged=()=>browsing()||genreBrowse();
  let filteredCount=0,sourceCounts=[0,0,0],pageIndex=0,remote=[],searchState='',searchTicket=0,searchTimer=0,searchAbort=null;
  const pageCursor=()=>alphabeticalCursorBase+pageIndex*pageSize;
  const total=()=>genreBrowse()?filteredCount:directoryCount;
  const canBrowseNext=()=>searchState==='ready'&&remote.length===pageSize&&(pageIndex+1)*pageSize<total();
  const order=()=>selected.slice(0,SHOWCASE_LIMIT);
  const label=id=>{const b=showcaseBand(id);return b?t(b.en,b.ko):picked.get(id)?.name||'';};
  const button=(kind,label,extra='')=>'<button type="button" data-monitor="'+kind+'" '+extra+'>'+label+'</button>';
  function result(){
    const fromQuery=genreFor(query),filter=fromQuery||genre,q=key(query);
    const local=SHOWCASE_BANDS.filter(b=>(filter==='all'||filter===genreOf(b))&&(!q||fromQuery||[key(b.en),key(b.ko),initials(b.ko)].some(v=>v.includes(q))));
    const hits=new Map();
    for(const entry of remote){
      const official=showcaseBand(entry.showcaseKey);
      if(filter==='unknown'&&(hasLineupGenres(entry.id)||(official?genreOf(official):entry.genre)!=='unknown'))continue;
      const id=entry.id;
      if(!hits.has(id))hits.set(id,entry);
    }
    if(searchState==='error'&&!hits.size)for(const b of local)hits.set(b.id,b);
    for(const tab of dialog.querySelectorAll('[data-genre]'))tab.setAttribute('aria-pressed',tab.dataset.genre===filter);
    dialog.querySelector('[data-genre-detail]').value=filter==='all'?'':filter;
    const pager=dialog.querySelector('.monitor-pagination');
    pager.hidden=(!paged()||!total())&&searchState!=='error';
    pager.querySelector('[data-monitor=prevPage]').disabled=pageIndex===0||searchState==='loading';
    pager.querySelector('[data-monitor=nextPage]').disabled=!canBrowseNext();
    pager.querySelector('[data-monitor=retrySearch]').hidden=searchState!=='error';
    for(const b of pager.querySelectorAll('[data-page-control]'))b.hidden=!paged();
    pager.querySelector('.monitor-page-number').textContent=(pageIndex+1)+' / '+Math.max(1,Math.ceil(total()/pageSize));
    const list=dialog.querySelector('.monitor-results'),old=document.activeElement?.dataset.showcaseBand;
    list.replaceChildren();
    const rows=[...hits].slice(0,20);
    list.innerHTML=rows.length?rows.map(([id,b])=>{
      const official=showcaseBand(id),name=official?t(b.en,b.ko):b.name;
      const i=selected.indexOf(id),marked=i>=0;
      return button('toggle','<span>'+esc(name)+'</span>','data-showcase-band="'+id+'" title="'+esc(name)+'" aria-pressed="'+marked+'" '+(!marked&&selected.length>=SHOWCASE_LIMIT?'disabled':''));
    }).join(''):'<p>'+t(searchState==='loading'?'Searching the artist catalog.':'No matches in this filter.',searchState==='loading'?'\uc544\ud2f0\uc2a4\ud2b8 \uba85\ub2e8\uc744 \uac80\uc0c9 \uc911\uc774\uc5d0\uc694.':'\ud574\ub2f9 \uc870\uac74\uc758 \uac80\uc0c9 \uacb0\uacfc\uac00 \uc5c6\uc5b4\uc694.')+'</p>';
    dialog.querySelector('.monitor-directory').textContent=searchState==='error'?t('The full directory did not load. Try the search again.','\uc804\uccb4 \uba85\ub2e8\uc744 \ubd88\ub7ec\uc624\uc9c0 \ubabb\ud588\uc5b4\uc694. \ub2e4\uc2dc \uac80\uc0c9\ud574\uc8fc\uc138\uc694.'):
      searchState==='loading'?t('Searching 8,234 artist records','\uc544\ud2f0\uc2a4\ud2b8 8,234\uac1c \uac80\uc0c9 \uc911'):
      genreBrowse()?t(filteredCount+' matches / artist '+sourceCounts[0]+' / work '+sourceCounts[1]+' / reference '+sourceCounts[2],
        filteredCount+'\uac1c \u00b7 \uc18c\uac1c '+sourceCounts[0]+' \u00b7 \uc791\ud488 '+sourceCounts[1]+' \u00b7 \ucc38\uace0 '+sourceCounts[2]):
      browsing()?t('8,234 artists / Korean alphabetical order','\uc544\ud2f0\uc2a4\ud2b8 8,234\uac1c \u00b7 \uac00\ub098\ub2e4\uc21c'):
      t('8,234 artist records searchable. Up to 20 matches shown.','\uc544\ud2f0\uc2a4\ud2b8 8,234\uac1c \uac80\uc0c9 \u00b7 \uacb0\uacfc \ucd5c\ub300 20\uac1c');
    if(old&&/^[a-z0-9-]+$/.test(old))list.querySelector('[data-showcase-band="'+old+'"]')?.focus({preventScroll:true});
  }
  function stopSearch(){
    searchTicket++;clearTimeout(searchTimer);searchAbort?.abort();searchAbort=null;
  }
  function queueSearch(){
    stopSearch();remote=[];
    const q=query.trim(),fromQuery=genreFor(q),filter=fromQuery||genre;
    const term=fromQuery?'':q;
    if(genreBrowse()){
      const rows=genreArtists(filter,key(term),key);
      filteredCount=rows.length;sourceCounts=genreEvidence(rows,filter);
      remote=rows.slice(pageIndex*pageSize,(pageIndex+1)*pageSize);
      searchState='ready';result();
      dialog.querySelector('.monitor-results').scrollTop=0;
      return;
    }
    const browse=browsing(),after=pageCursor();
    if(!browse&&!term){searchState='';result();return;}
    const ticket=searchTicket;searchState='loading';result();
    searchTimer=setTimeout(async()=>{
      const ctrl=new AbortController();searchAbort=ctrl;
      try{
        const data=await (browse?fetchLineupPage(after,ctrl.signal):fetchLineupResults(term,null,ctrl.signal));
        if(ticket!==searchTicket||dialog.hidden)return;
        remote=data;searchState='ready';result();
        dialog.querySelector('.monitor-results').scrollTop=0;
      }catch{
        if(ticket!==searchTicket||dialog.hidden)return;
        searchState='error';result();
      }
    },170);
  }
  const startState=()=>{
    const needsDefaults=!canLaunch(),defaults=needsDefaults&&canUseLineupDefaults();
    return {selection:prepared,defaults,allowed:!!prepared&&(!needsDefaults||defaults)};
  };
  const videoLinks=lineup=>prepared?lineupVideoLinks(lineup,prepared.names,Object.fromEntries(lineup.map(id=>[id,picked.get(id)?.name]))):null;
  function lower(){
    const lineup=order(),linksByAct=videoLinks(lineup),start=startState();
    const playlist=linksByAct?.playlist,url=playlist||linksByAct?.individual[lineup[0]];
    dialog.querySelector('.monitor-slots').innerHTML=Array.from({length:SHOWCASE_LIMIT},(_,i)=>{const id=lineup[i];return '<li><small>0'+(i+1)+'</small><strong title="'+esc(id?label(id):'')+'">'+(id?esc(label(id)):t('Open slot','\ube48 \uc790\ub9ac'))+'</strong>'+(id?'<div class="monitor-edits">'+button('up','&#9664;','data-pos="'+i+'" aria-label="'+esc(t('Move earlier','\uc55e\uc73c\ub85c'))+'" '+(i===0?'disabled':''))+button('down','&#9654;','data-pos="'+i+'" aria-label="'+esc(t('Move later','\ub4a4\ub85c'))+'" '+(i===lineup.length-1?'disabled':''))+button('remove','&times;','data-pos="'+i+'" aria-label="'+esc(t('Remove','\uc81c\uc678')+' '+label(id))+'"')+'</div>':'')+'</li>';}).join('');
    dialog.querySelector('.monitor-count').textContent=lineup.length+' / '+SHOWCASE_LIMIT;
    const ready=!!url;
    const status=!start.selection?t('Choose one to five acts from the directory.','\uac80\uc0c9 \uacb0\uacfc\uc5d0\uc11c 1~5\ud300\uc744 \uc120\ud0dd\ud558\uc138\uc694.'):
      ready?t('Start the show now, with or without YouTube.','\uacf5\uc5f0\uc744 \ubc14\ub85c \uc2dc\uc791\ud560 \uc218 \uc788\uc5b4\uc694. YouTube\ub294 \uc120\ud0dd \uc0ac\ud56d\uc785\ub2c8\ub2e4.'):t('You can start the show now.','\uacf5\uc5f0\uc744 \ubc14\ub85c \uc2dc\uc791\ud560 \uc218 \uc788\uc5b4\uc694.');
    dialog.querySelector('[data-showcase-status]').textContent=status;
    const link=dialog.querySelector('[data-showcase-youtube]');
    link.hidden=!ready;
    if(ready)link.href=url;else link.removeAttribute('href');
    link.textContent=playlist&&lineup.length>1?t('Open YouTube playlist','YouTube \uc7ac\uc0dd\ubaa9\ub85d \uc5f4\uae30'):t('Open YouTube link','YouTube \ub9c1\ud06c \uc5f4\uae30');
    const showcaseStart=dialog.querySelector('[data-showcase-launch]');
    showcaseStart.hidden=!lineup.length;showcaseStart.disabled=!start.allowed;
    dialog.querySelector('[data-monitor-prep]').hidden=hidePreparation()||canLaunch()||start.defaults;
    const individual=dialog.querySelector('.monitor-video-fallback'),links=individual.querySelector('.showcase-links');
    individual.hidden=tab!=='lineup'||!!info().operation||!ready||lineup.length<2;
    if(showSearchLinks&&!individual.hidden)individual.open=true;
    else if(!showSearchLinks)individual.open=false;
    if(links.dataset.revision!==String(revision)){
      links.dataset.revision=String(revision);
      links.innerHTML=ready?lineup.map(id=>'<a href="'+esc(linksByAct.individual[id])+'" data-showcase-youtube-act target="_blank" rel="noopener noreferrer">'+esc(label(id))+'</a>').join(''):'';
    }
  }
  const todayKST=()=>scheduleDateKST();
  const venueEvents=()=>scheduledEvents.filter(row=>row.venue===['freebird','ff','petsounds'][owner()]&&isUpcomingEvent(row)).slice().sort((a,b)=>a.date.localeCompare(b.date)||String(a.start||'').localeCompare(String(b.start||''))||a.title.localeCompare(b.title));
  let posterCleanup=null,posterEventId='',scheduleRenderedDate='',scheduleRenderedKey='',dateRefreshTimer=null;
  const clearPoster=()=>{posterCleanup?.();posterCleanup=null;posterEventId='';};
  const currentEvent=()=>venueEvents().find(row=>row.id===scheduleId)||venueEvents()[0];
  const safeURL=value=>typeof value==='string'&&/^https:\/\//.test(value)?value:'';
  function renderSchedule(){
    const panel=dialog.querySelector('.monitor-scheduled');
    const date=todayKST(),list=venueEvents(),key=list.map(row=>row.id).join('|'),item=currentEvent();
    if(!item){clearPoster();scheduleRenderedDate=date;scheduleRenderedKey=key;scheduleId='';importedSchedule=null;panel.innerHTML='<p>'+t('No confirmed events are listed.','\uc608\uc815 \uacf5\uc5f0 \uc815\ubcf4\uac00 \uc5c6\uc2b5\ub2c8\ub2e4.')+'</p>';return;}
    scheduleId=item.id;
    if(importedSchedule&&importedSchedule.selection.event.id!==item.id)importedSchedule=null;
    const ready=importedSchedule?.selection.event.id===item.id,selection=scheduledSelection(item);
    const importButton=panel.querySelector('[data-monitor="importSchedule"]'),startButton=panel.querySelector('[data-monitor="startSchedule"]');
    if(posterEventId===item.id&&scheduleRenderedDate===date&&scheduleRenderedKey===key&&importButton&&startButton){
      importButton.disabled=!selection||ready;
      importButton.textContent=ready?(item.kind==='dj'?t('DJ added','DJ \ub4f1\ub85d \uc644\ub8cc'):t('Lineup added','\ub77c\uc778\uc5c5 \ucd94\uac00 \uc644\ub8cc')):(item.kind==='dj'?t('Add DJ','DJ \ub4f1\ub85d'):t('Add full lineup','\ub77c\uc778\uc5c5 \uc804\uccb4 \ucd94\uac00'));
      startButton.disabled=!ready||!(canLaunch()||canUseLineupDefaults());
      return;
    }
    clearPoster();scheduleRenderedDate=date;scheduleRenderedKey=key;
    const acts=item.acts||[],references=item.videos||[];
    const official=safeURL(item.original||item.source);
    panel.innerHTML='<section class="schedule-dates"><h2>'+t('Upcoming shows','\uc608\uc815 \uacf5\uc5f0')+'</h2>'+list.map(row=>button('scheduleDate',esc(row.date)+' '+esc(row.start||'')+'<small>'+esc(row.title)+'</small>','data-schedule-id="'+esc(row.id)+'" aria-pressed="'+(row.id===item.id)+'"')).join('')+'</section>'+
      '<section class="schedule-poster"><h2>'+esc(item.title)+'</h2><p>'+esc(item.start||'')+' '+esc(item.price||'')+'</p><div class="schedule-poster-image">'+(official?'<a href="'+esc(official)+'" target="_blank" rel="noopener noreferrer"><span>'+t('View the official Instagram poster','\uacf5\uc2dd Instagram \ud3ec\uc2a4\ud130 \ubcf4\uae30')+'</span></a>':'<span>'+t('Official poster unavailable','\uacf5\uc2dd \ud3ec\uc2a4\ud130 \ubbf8\ud655\uc778')+'</span>')+'</div>'+
      (item.captionPreview?'<p class="schedule-caption-preview">'+esc(item.captionPreview)+'</p>':'')+
      (official?'<a href="'+esc(official)+'" target="_blank" rel="noopener noreferrer">'+t('Official source','\uacf5\uc2dd \ucd9c\ucc98')+' '+esc(item.sourceAccount||'Instagram')+'</a>':'')+
      (item.officialNotes?'<p>'+esc(t('See the official event announcement for details.',item.officialNotes))+'</p>':'')+'</section>'+
      '<section class="schedule-lineup"><h2>'+(item.kind==='dj'?'DJ':t('Confirmed lineup','\ud655\uc778\ub41c \ub77c\uc778\uc5c5'))+'</h2><ol>'+acts.map(act=>'<li><small>'+esc((act.date&&act.date!==item.date?act.date+' ':'')+(act.time||''))+'</small><strong>'+esc(act.name)+'</strong>'+(item.kind==='live'&&!act.videoId?' <em>'+t('Video pending verification','\uc601\uc0c1 \ud655\uc778 \uc911')+'</em>':'')+'</li>').join('')+'</ol>'+
      (item.kind==='dj'&&item.theme?'<p>'+esc(item.theme)+'</p>':'')+
      (item.kind==='dj'?'<h3>'+t('DJ YouTube videos (not the performance itself)','DJ YouTube \uc601\uc0c1 (\uc2e4\uc81c \uacf5\uc5f0\uacfc \ubcc4\ub3c4)')+'</h3><ol>'+(references.length?references.map(ref=>'<li>'+esc(ref.name)+' <small>'+esc(ref.title||'')+'</small></li>').join(''):'<li>'+t('YouTube videos pending verification','YouTube \uc601\uc0c1 \ud655\uc778 \uc911')+'</li>')+'</ol>':'')+
      (item.selectionNote?'<p>'+esc(t(item.selectionNote,'\uacf5\uc5f0 \uacf5\uc9c0\uc5d0 \uac1c\ubcc4 \uc544\ud2f0\uc2a4\ud2b8\uba85\uc774 \uc5c6\uc5b4 \uc7a5\ub974\uc640 \uc2dc\ub300\ub97c \uae30\uc900\uc73c\ub85c \uc120\uc815\ud55c YouTube \uc601\uc0c1\uc785\ub2c8\ub2e4. \uc2e4\uc81c \uc120\uace1 \ubaa9\ub85d\uc774 \uc544\ub2d9\ub2c8\ub2e4.'))+'</p>':'')+(item.orderUnconfirmed?'<p>'+t('Actual performance order not confirmed.','\uc2e4\uc81c \uacf5\uc5f0 \uc21c\uc11c \ubbf8\ud655\uc778')+'</p>':'')+(item.lineupPartial?'<p>'+t('Lineup information is incomplete.','\ub77c\uc778\uc5c5 \uc77c\ubd80\ub9cc \ud655\uc778\ub428')+'</p>':'')+
      button('importSchedule',ready?(item.kind==='dj'?t('DJ added','DJ \ub4f1\ub85d \uc644\ub8cc'):t('Lineup added','\ub77c\uc778\uc5c5 \ucd94\uac00 \uc644\ub8cc')):(item.kind==='dj'?t('Add DJ','DJ \ub4f1\ub85d'):t('Add full lineup','\ub77c\uc778\uc5c5 \uc804\uccb4 \ucd94\uac00')),(!selection||ready?'disabled':''))+
      button('startSchedule',t('Start show','\uacf5\uc5f0 \uc2dc\uc791'),(!ready||!(canLaunch()||canUseLineupDefaults())?'disabled':''))+'</section>';
    posterEventId=item.id;
    posterCleanup=mountInstagramPoster(panel.querySelector('.schedule-poster-image'),item,t);
  }
  function draw(){
    clearPoster();
    const [,en,ko,art,face,enLine,koLine]=owners[owner()]||owners[2];
    dialog.dataset.owner=art;
    const birthdayAnimation=art==='edison'&&!birthdayShown;
    if(art==='edison')birthdayShown=true;
    const details=info();
    dialog.setAttribute('aria-label',t('Planning room','\uae30\ud68d\uc2e4'));
    dialog.innerHTML='<nav class="monitor-room-tabs" aria-label="'+t('Planning sections','\uae30\ud68d\uc2e4 \uba54\ub274')+'">'+
      '<div class="monitor-room-nav">'+button('tab',t("Today's lineup",'\uc624\ub298\uc758 \ub77c\uc778\uc5c5'),'data-room-tab="lineup"')+button('tab',t('Upcoming shows','\uc608\uc815 \uacf5\uc5f0'),'data-room-tab="scheduled"')+(hidePreparation()?'':button('tab',t('Show prep','\uacf5\uc5f0 \uc900\ube44'),'data-room-tab="booking"'))+'<button type="button" data-action="ui:staff">'+t('Staff','\uc9c1\uc6d0')+'</button><button type="button" data-action="ui:upgrades">'+t('Facilities','\uc2dc\uc124')+'</button></div>'+
      '<div class="monitor-header-actions"><strong class="monitor-day" data-monitor-day></strong><strong class="monitor-count"></strong><button type="button" data-action="ui:language">'+t('Korean','ENGLISH')+'</button><button type="button" data-action="lobby">'+t('Save / Lobby','\uc800\uc7a5 / \ub85c\ube44')+'</button></div></nav>'+
      '<div class="monitor-scene monitor-pane" data-monitor-pane="lineup"><section class="monitor-illustration">'+planningRoomArtwork(art,asset,t(en,ko)+' '+t('booking office','\uae30\ud68d\uc2e4'),birthdayAnimation)+'<div class="monitor-speech"><img src="'+esc(asset(face))+'" alt=""><div><strong>'+esc(t(en,ko))+'</strong><p>'+esc(t(enLine,koLine))+'</p></div></div></section>'+
      '<section class="monitor-terminal"><div class="monitor-bezel">MONITOR 01 / LIVE CUE</div><div class="monitor-search"><input data-monitor-query type="search" maxlength="70" placeholder="'+t('Name, initials or genre','\ud55c\uae00\u00b7\uc601\ubb38\u00b7\uc22b\uc790 / \ud300\uba85\u00b7\ucd08\uc131\u00b7\uc7a5\ub974')+'" aria-label="'+t('Search band name, initials or genre','\ud300\uba85\u00b7\ucd08\uc131\u00b7\uc7a5\ub974 \uac80\uc0c9')+'">'+button('clear',t('Clear','\uc9c0\uc6b0\uae30'))+button('tab',t('Upcoming','\uc608\uc815 \uacf5\uc5f0'),'data-room-tab="scheduled"')+'</div>'+
      '<div class="monitor-genres" role="group" aria-label="'+t('Genres','\uc7a5\ub974')+'">'+button('genre',genreName('all',t),'data-genre="all"')+
      '<select data-genre-detail aria-label="'+t('Detailed genre','\uc138\ubd80 \uc7a5\ub974')+'"><option value="">'+t('More genres','\uc138\ubd80 \uc7a5\ub974')+'</option>'+
      genres.filter(([id])=>id!=='all').slice().sort((a,b)=>t(a[1],a[2]).localeCompare(t(b[1],b[2]),t('en','ko'))).map(([id,en,ko])=>'<option value="'+id+'">'+esc(t(en,ko))+'</option>').join('')+'</select>'+
      quickGenres.slice(1).map(id=>button('genre',genreName(id,t),'data-genre="'+id+'"')).join('')+'</div>'+
      '<p class="monitor-directory" role="status"></p><div class="monitor-results" aria-label="'+t('Available bands','\uc120\ud0dd \uac00\ub2a5\ud55c \ubc34\ub4dc')+'"></div>'+
      '<nav class="monitor-pagination" aria-label="'+t('Artist directory pages','\uc544\ud2f0\uc2a4\ud2b8 \ubaa9\ub85d \ud398\uc774\uc9c0')+'">'+button('prevPage',t('Previous','\uc774\uc804'),'data-page-control')+'<span class="monitor-page-number" data-page-control aria-live="polite"></span>'+button('nextPage',t('Next','\ub2e4\uc74c'),'data-page-control')+button('retrySearch',t('Retry','\ub2e4\uc2dc \ubd88\ub7ec\uc624\uae30'),'hidden')+'</nav><div class="monitor-cue" tabindex="-1"><h3>'+t('Set order','\uacf5\uc5f0 \uc21c\uc11c')+'</h3><ol class="monitor-slots"></ol></div></section></div>'+
      '<div class="monitor-pane monitor-scheduled" data-monitor-pane="scheduled" hidden></div><div class="monitor-pane monitor-booking" data-monitor-pane="booking" hidden></div><div class="monitor-pane monitor-manage" data-monitor-pane="manage" hidden></div>'+
      '<footer data-monitor-footer><p class="showcase-note" data-showcase-status role="status"></p>'+'<button type="button" data-monitor="tab" data-room-tab="booking" data-monitor-prep>'+t('Show prep','\uacf5\uc5f0 \uc900\ube44')+'</button><a data-showcase-youtube target="_blank" rel="noopener noreferrer" hidden></a><button type="button" data-showcase-launch>'+t('Start show','\uacf5\uc5f0 \uc2dc\uc791')+'</button></footer>'+
      '<details class="monitor-video-fallback" hidden><summary>'+t('Links by act','\ud300\ubcc4 YouTube \ub9c1\ud06c')+'</summary><div class="showcase-links"></div></details><p class="monitor-disclaimer">'+(mobile?t('Tap Play in YouTube if needed. A floating player depends on your device and YouTube settings.','\ud544\uc694\ud558\uba74 YouTube\uc5d0\uc11c \uc7ac\uc0dd\uc744 \ub204\ub974\uc138\uc694. \uc791\uc740 \ucc3d\uc740 \uae30\uae30\uc640 YouTube \uc124\uc815\uc5d0 \ub530\ub77c\uc694.')+' ':'')+t('Stage animations are fictional and do not sync to YouTube.','\uac00\uc0c1 \ubb34\ub300 \uc560\ub2c8\uba54\uc774\uc158\uc740 YouTube\uc640 \uc790\ub3d9 \ub3d9\uae30\ud654\ub418\uc9c0 \uc54a\uc544\uc694.')+'</p>';
    dialog.querySelector('[data-monitor-query]').value=query;
    result();lower();
    locale=t('en','ko');ownerAt=owner();bookingSignature=operationSignature='';lastPanel=null;
    update(details);
  }
  function update(details=info()){
    if(dialog.hidden)return;
    if(locale!==t('en','ko')||ownerAt!==owner()){draw();return;}
    const day=dialog.querySelector('[data-monitor-day]'),caption=t('Day ','')+details.day+t('','\uc77c\ucc28')+' / '+details.cash;
    if(day.textContent!==caption)day.textContent=caption;
    const panel=details.operation?'manage':tab==='scheduled'?'scheduled':hidePreparation()?'lineup':tab;
    for(const section of dialog.querySelectorAll('[data-monitor-pane]'))section.hidden=section.dataset.monitorPane!==panel;
    for(const trigger of dialog.querySelectorAll('[data-room-tab]'))trigger.setAttribute('aria-pressed',String(trigger.dataset.roomTab===panel));
    dialog.querySelector('[data-monitor-footer]').hidden=panel!=='lineup';
    dialog.querySelector('.monitor-disclaimer').hidden=panel!=='lineup';
    const fallback=dialog.querySelector('.monitor-video-fallback');
    fallback.hidden=panel!=='lineup'||!prepared||order().length<2;
    if(panel!=='scheduled'&&posterEventId)clearPoster();
    if(panel==='scheduled'){if(lastPanel!==panel||lastReady!==details.ready||scheduleRenderedDate!==todayKST()||scheduleRenderedKey!==venueEvents().map(row=>row.id).join('|'))renderSchedule();}
    else if(panel==='booking'){
      const markup=booking(),signature=markup+'|'+details.ready;
      if(bookingSignature!==signature){
        const content=dialog.querySelector('.monitor-booking');
        const focus=content.contains(document.activeElement)?document.activeElement:null;
        const oldAction=focus?.dataset.action,oldPayload=focus?.dataset.payload;
        content.innerHTML=markup+'<footer><button type="button" data-monitor="tab" data-room-tab="lineup">'+t('Back to lineup','\ub77c\uc778\uc5c5\uc73c\ub85c')+'</button></footer>';
        [...content.querySelectorAll('[data-action]')].find(node=>node.dataset.action===oldAction&&node.dataset.payload===oldPayload)?.focus({preventScroll:true});
        bookingSignature=signature;
      }
    }else if(panel==='manage'){
      const markup=details.operation;
      if(operationSignature!==markup){
        const content=dialog.querySelector('.monitor-manage');
        const scroll=content.querySelector('.operations-list')?.scrollTop||0;
        content.innerHTML=markup;const list=content.querySelector('.operations-list');if(list)list.scrollTop=scroll;
        operationSignature=markup;
      }
    }else if(details.ready!==lastReady||lastPanel!==panel){
      lower();
    }
    lastReady=details.ready;lastPanel=panel;
  }
  function changed(){
    revision++;showSearchLinks=false;
    const lineup=order();
    prepared=normalizeShowcaseSelection(lineup,{manual:true,
      names:Object.fromEntries(lineup.map(id=>[id,label(id)])),
      models:Object.fromEntries(lineup.map(id=>[id,picked.get(id)?.showcaseKey||id]))});
    result();lower();
  }
  dialog.addEventListener('change',event=>{
    if(!event.target.matches('[data-genre-detail]'))return;
    genre=event.target.value||'all';pageIndex=0;
    if(genreFor(query)){query='';dialog.querySelector('[data-monitor-query]').value='';}
    queueSearch();
  });
  dialog.addEventListener('input',event=>{if(event.target.matches('[data-monitor-query]')){query=event.target.value;pageIndex=0;queueSearch();}});
  dialog.addEventListener('click',event=>{
    const link=event.target.closest('[data-showcase-youtube],[data-showcase-youtube-act]');
    if(link){
      if(link.hidden||!link.hasAttribute('href')||!prepared){event.preventDefault();return;}
      if(event.defaultPrevented)return;
      externalAudio=true;
      if(link.hasAttribute('data-showcase-youtube')){
        showSearchLinks=true;
        const details=dialog.querySelector('.monitor-video-fallback');
        if(!details.hidden)details.open=true;
      }
      return;
    }
    if(event.target.closest('[data-showcase-launch]')){
      const lineup=order(),start=startState();
      if(!start.allowed)return;
      const links=videoLinks(lineup);
      const selection=links?.playlist?normalizeShowcaseSelection(lineup,{...start.selection,manual:false,videos:links.videos}):null;
      launch(lineup,selection||start.selection,start.defaults);
      return;
    }
    const b=event.target.closest('[data-monitor]');
    if(!b)return;
    const act=b.dataset.monitor,id=b.dataset.showcaseBand,i=Number(b.dataset.pos);
    const lineupEdit=act==='toggle'||act==='remove'||act==='up'||act==='down';
    if(lineupEdit&&document.activeElement?.matches('[data-monitor-query]'))document.activeElement.blur();
    let selector='',fallback='';
    if(act==='tab'){
      tab=b.dataset.roomTab==='scheduled'?'scheduled':b.dataset.roomTab==='booking'&&!hidePreparation()?'booking':'lineup';
      const close=info().operation?dialog.querySelector('.monitor-manage .operations-close'):null;if(close)close.click();
      update();return;
    }else if(act==='scheduleDate'){
      scheduleId=b.dataset.scheduleId;importedSchedule=null;renderSchedule();return;
    }else if(act==='importSchedule'){
      importedSchedule=scheduledSelection(currentEvent());renderSchedule();return;
    }else if(act==='startSchedule'){
      if(!importedSchedule||importedSchedule.selection.event.id!==currentEvent()?.id||!isUpcomingEvent(currentEvent())||!(canLaunch()||canUseLineupDefaults())){importedSchedule=null;renderSchedule();return;}
      launch(importedSchedule.lineup,importedSchedule.selection,!canLaunch());return;
    }else if(act==='toggle'){
      const j=selected.indexOf(id);
      if(j>=0){selected.splice(j,1);picked.delete(id);}else if(selected.length<SHOWCASE_LIMIT){const entry=remote.find(r=>r.id===id);if(entry)picked.set(id,entry);if(entry||showcaseBand(id))selected.push(id);}
      changed();selector='[data-showcase-band="'+id+'"]';
    }else if(act==='prevPage'||act==='nextPage'||act==='retrySearch'){
      if(act==='prevPage'&&pageIndex>0)pageIndex--;
      if(act==='nextPage'&&canBrowseNext()){
        pageIndex++;
      }
      queueSearch();return;
    }else if(act==='genre'||act==='clear'){
      pageIndex=0;
      if(act==='clear'||genreFor(query))query='';
      if(act==='genre')genre=b.dataset.genre;
      const input=dialog.querySelector('[data-monitor-query]');input.value=query;queueSearch();
      if(act==='clear')input.focus();
    }else if(act==='remove'){
      if(!selected[i])return;
      const removed=selected.splice(i,1)[0];
      picked.delete(removed);changed();
      selector=selected.length?'[data-monitor="remove"][data-pos="'+Math.min(i,selected.length-1)+'"]':'[data-showcase-band="'+removed+'"]';
      fallback='.monitor-cue';
    }else if(act==='up'||act==='down'){
      const j=i+(act==='up'?-1:1);
      if(selected[i]&&selected[j])[selected[i],selected[j]]=[selected[j],selected[i]];
      changed();selector='[data-monitor="'+act+'"][data-pos="'+j+'"]:not([disabled])';
      fallback='[data-monitor="remove"][data-pos="'+j+'"]';
    }
    if(selector&&event.detail===0)(dialog.querySelector(selector)||(fallback?dialog.querySelector(fallback):null))?.focus({preventScroll:true});
  });
  return {
    open(){
      if(!dialog.hidden){update();return;}
      dialog.hidden=false;draw();queueSearch();
      clearInterval(dateRefreshTimer);dateRefreshTimer=setInterval(()=>{if(!dialog.hidden&&tab==='scheduled'&&(scheduleRenderedDate!==todayKST()||scheduleRenderedKey!==venueEvents().map(row=>row.id).join('|')))update();},10000);
      if(order().length&&!prepared)changed();
    },
    close(){birthdayShown=false;clearPoster();clearInterval(dateRefreshTimer);dateRefreshTimer=null;dialog.hidden=true;stopSearch();},
    update,
    setInert(value){dialog.inert=value;},
    reset(){clearPoster();scheduleRenderedDate='';scheduleRenderedKey='';revision++;stopSearch();picked.clear();remote=[];searchState='';pageIndex=0;selected=[];query='';genre='all';tab='lineup';scheduleId='';importedSchedule=null;externalAudio=false;prepared=null;showSearchLinks=false;lastReady=null;},
    get active(){return !dialog.hidden;},
    get externalAudio(){return externalAudio;}
  };
}
