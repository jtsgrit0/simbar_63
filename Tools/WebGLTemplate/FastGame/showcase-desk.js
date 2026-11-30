import {SHOWCASE_BANDS,SHOWCASE_LIMIT,sanitizeShowcase,showcaseBand,youtubeVideoUrl,showcaseYoutubeUrl} from './showcase.js';
import {SHOWCASE_MUSIC,loadShowcaseMusic,showcaseMusicFor} from './showcase-music.js';
import {fetchLineupPage,fetchLineupResults} from './lineup-catalog.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const initial='\u3131\u3132\u3134\u3137\u3138\u3139\u3141\u3142\u3143\u3145\u3146\u3147\u3148\u3149\u314a\u314b\u314c\u314d\u314e';
const key=value=>String(value).normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}\s]/gu,'').replace(/[\u1100-\u1112]/g,c=>initial[c.charCodeAt(0)-0x1100]);
const initials=value=>Array.from(key(value),c=>{const a=c.charCodeAt(0)-0xac00;return a>=0&&a<11172?initial[Math.floor(a/588)]:c;}).join('');
const owners=[
  ['FREEBIRD','Jessy','\uc81c\uc2dc','jessy','owner-female.png','Start with a singer-songwriter. For the closer, find an alternative rock band with a rough guitar sound.','\uc2f1\uc5b4\uc1a1\ub77c\uc774\ud130 \ud55c \ud300\ubd80\ud130 \ucc3e\uc544\ubd10. \uc5bc\ud130\ub108\ud2f0\ube0c \ub77d\uc740 \ubc34\ub4dc \uc0ac\uc6b4\ub4dc\uac00 \uac70\uce5c \ucabd\uc73c\ub85c.'],
  ['CLUB FF','Edison','\uc5d0\ub514\uc2a8','edison','owner-ff.png','Listen to the metal picks first. For hardcore, pick a band whose drummer can drive the whole stage.','\uba54\ud0c8 \ud6c4\ubcf4\ubd80\ud130 \ub4e4\uc5b4\ubd10. \ud558\ub4dc\ucf54\uc5b4\ub294 \ub4dc\ub7fc\uc774 \ubb34\ub300\ub97c \ub04c\uace0 \uac00\ub294 \ud300\uc73c\ub85c.'],
  ['PET SOUNDS','Jaiden','\uc81c\uc774\ub4e0','jaiden','owner-pet.png','Pick one pop act and one jazz act. I want the voices and instruments to fit together.','\ud31d \ud55c \ud300, \uc7ac\uc988 \ud55c \ud300\ubd80\ud130 \uace8\ub77c\ubcf4\uc790. \ubaa9\uc18c\ub9ac\uc640 \uc545\uae30 \uc18c\ub9ac\uac00 \uc798 \uc5b4\uc6b8\ub9ac\uba74 \uc88b\uaca0\uc5b4.']
];
const genres=[
  ['all','All','\uc804\uccb4'],['metal','Metal','\uba54\ud0c8'],['rock','Rock','\ub85d',['\ub77d','alternative rock','\uc5bc\ud130\ub108\ud2f0\ube0c \ub77d']],['punk','Punk','\ud391\ud06c'],
  ['pop','Pop','\ud31d'],['electronic','Electronic','\uc77c\ub809\ud2b8\ub85c\ub2c9'],['unknown','Unclassified','\ubbf8\ubd84\ub958']
];
const genreFor=q=>genres.slice(1).find(row=>[row[1],row[2],...(row[3]||[])].some(v=>key(v)===key(q)))?.[0];
const genreOf=band=>band.genre||'unknown';
export const isAppleMobile=()=>/iPhone|iPod|iPad/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
export function createShowcaseDesk({host,t,asset,owner,canLaunch,canUseLineupDefaults,launch,booking,info}){
  const dialog=document.createElement('section');
  dialog.hidden=true;
  dialog.className='showcase-dialog showcase-monitor showcase-room';
  dialog.setAttribute('aria-labelledby','showcase-title');
  host.append(dialog);
  const apple=isAppleMobile(),mobile=apple||navigator.userAgentData?.platform==='Android'||/\bAndroid\b/i.test(navigator.userAgent);
  let tab='lineup',locale='',ownerAt=-1,bookingSignature='',operationSignature='';
  let selected=[],genre='all',query='',awaiting=false,pending=false,music=SHOWCASE_MUSIC,sessionMusic=null,refreshToken=0;
  let lastReady=null,lastPanel=null;
  const picked=new Map();
  const directoryCount=8234,pageSize=20;
  const browsing=()=>!query.trim()&&genre==='all';
  let cursors=[0],pageIndex=0,remote=[],searchState='',searchTicket=0,searchTimer=0,searchAbort=null;
  const rank=r=>Number(r.id.slice(7));
  const nextCursor=()=>searchState==='ready'&&remote.length===pageSize?rank(remote[remote.length-1]):0;
  const canBrowseNext=()=>nextCursor()>cursors[pageIndex]&&nextCursor()<directoryCount;
  const order=()=>selected.slice(0,SHOWCASE_LIMIT);
  const label=id=>{const b=showcaseBand(id);return b?t(b.en,b.ko):picked.get(id)?.name||'';};
  const button=(kind,label,extra='')=>'<button type="button" data-monitor="'+kind+'" '+extra+'>'+label+'</button>';
  function result(){
    const fromQuery=genreFor(query),filter=fromQuery||genre,q=key(query);
    const local=SHOWCASE_BANDS.filter(b=>(filter==='all'||filter===genreOf(b))&&(!q||fromQuery||[key(b.en),key(b.ko),initials(b.ko)].some(v=>v.includes(q))));
    const hits=new Map((browsing()&&searchState!=='error'?[]:local).map(b=>[b.id,b]));
    for(const entry of remote){
      const official=showcaseBand(entry.showcaseKey);
      if(filter!=='all'&&(official?genreOf(official):entry.genre)!==filter)continue;
      const id=official?.id||entry.id;
      if(!hits.has(id))hits.set(id,official||entry);
    }
    for(const tab of dialog.querySelectorAll('[data-genre]'))tab.setAttribute('aria-pressed',tab.dataset.genre===filter);
    const pager=dialog.querySelector('.monitor-pagination');
    pager.hidden=!browsing()&&searchState!=='error';
    pager.querySelector('[data-monitor=prevPage]').disabled=pageIndex===0||searchState==='loading';
    pager.querySelector('[data-monitor=nextPage]').disabled=!canBrowseNext();
    pager.querySelector('[data-monitor=retrySearch]').hidden=searchState!=='error';
    for(const b of pager.querySelectorAll('[data-page-control]'))b.hidden=!browsing();
    pager.querySelector('.monitor-page-number').textContent=(pageIndex+1)+' / '+Math.ceil(directoryCount/pageSize);
    const list=dialog.querySelector('.monitor-results'),old=document.activeElement?.dataset.showcaseBand;
    list.replaceChildren();
    const rows=[...hits].slice(0,20);
    list.innerHTML=rows.length?rows.map(([id,b])=>{
      const official=showcaseBand(id),name=official?t(b.en,b.ko):b.name;
      const i=selected.indexOf(id),marked=i>=0;
      const caption=official?'':b.alias&&key(b.alias)!==key(name)?b.alias:t('Video not verified','\uc601\uc0c1 \ubbf8\ud655\uc778');
      return button('toggle','<span>'+esc(name)+(caption?'<small>'+esc(caption)+'</small>':'')+'</span><b aria-hidden="true">'+(marked?i+1:'+')+'</b>','data-showcase-band="'+id+'" title="'+esc(name)+'" aria-pressed="'+marked+'" '+(!marked&&selected.length>=SHOWCASE_LIMIT?'disabled':''));
    }).join(''):'<p>'+t(searchState==='loading'?'Searching the artist catalog.':'No matches in this filter.',searchState==='loading'?'\uc544\ud2f0\uc2a4\ud2b8 \uba85\ub2e8\uc744 \uac80\uc0c9 \uc911\uc774\uc5d0\uc694.':'\ud574\ub2f9 \uc870\uac74\uc758 \uac80\uc0c9 \uacb0\uacfc\uac00 \uc5c6\uc5b4\uc694.')+'</p>';
    dialog.querySelector('.monitor-directory').textContent=searchState==='error'?t('The full directory did not load. Try the search again.','\uc804\uccb4 \uba85\ub2e8\uc744 \ubd88\ub7ec\uc624\uc9c0 \ubabb\ud588\uc5b4\uc694. \ub2e4\uc2dc \uac80\uc0c9\ud574\uc8fc\uc138\uc694.'):
      searchState==='loading'?t('Searching 8,234 artist records','\uc544\ud2f0\uc2a4\ud2b8 8,234\uac1c \uac80\uc0c9 \uc911'):
      browsing()?t('Full directory: 8,234 artists','\uc804\uccb4 \uc544\ud2f0\uc2a4\ud2b8 8,234\uac1c'):
      t('8,234 artist records searchable. Up to 20 matches shown.','\uc544\ud2f0\uc2a4\ud2b8 8,234\uac1c \uac80\uc0c9 \u00b7 \uacb0\uacfc \ucd5c\ub300 20\uac1c');
    if(old&&/^[a-z0-9-]+$/.test(old))list.querySelector('[data-showcase-band="'+old+'"]')?.focus({preventScroll:true});
  }
  function stopSearch(){
    searchTicket++;clearTimeout(searchTimer);searchAbort?.abort();searchAbort=null;
  }
  function queueSearch(){
    stopSearch();remote=[];
    const q=query.trim(),fromQuery=genreFor(q),filter=fromQuery||genre;
    const catalogGenre=['metal','electronic'].includes(filter)?filter:null;
    const term=fromQuery?'':q;
    const browse=browsing(),after=cursors[pageIndex];
    if(!browse&&!term&&!catalogGenre){searchState='';result();return;}
    const ticket=searchTicket;searchState='loading';result();
    searchTimer=setTimeout(async()=>{
      const ctrl=new AbortController();searchAbort=ctrl;
      try{
        const data=await (browse?fetchLineupPage(after,ctrl.signal):fetchLineupResults(term,catalogGenre,ctrl.signal));
        if(ticket!==searchTicket||dialog.hidden)return;
        remote=data;searchState='ready';result();
        dialog.querySelector('.monitor-results').scrollTop=0;
      }catch{
        if(ticket!==searchTicket||dialog.hidden)return;
        searchState='error';result();
      }
    },170);
  }
  function lower(){
    const lineup=order(),verified=sanitizeShowcase(lineup),unverified=lineup.length-verified.length,current=sessionMusic||music,videos=showcaseMusicFor(verified,current),url=showcaseYoutubeUrl(verified,videos);
    dialog.querySelector('.monitor-slots').innerHTML=Array.from({length:SHOWCASE_LIMIT},(_,i)=>{const id=lineup[i];return '<li><small>0'+(i+1)+'</small><strong title="'+esc(id?label(id):'')+'">'+(id?esc(label(id)):t('Open slot','\ube48 \uc790\ub9ac'))+'</strong>'+(id?'<div class="monitor-edits">'+button('up','&#9664;','data-pos="'+i+'" aria-label="'+esc(t('Move earlier','\uc55e\uc73c\ub85c'))+'" '+(i===0?'disabled':''))+button('down','&#9654;','data-pos="'+i+'" aria-label="'+esc(t('Move later','\ub4a4\ub85c'))+'" '+(i===lineup.length-1?'disabled':''))+button('remove','&times;','data-pos="'+i+'" aria-label="'+esc(t('Remove','\uc81c\uc678')+' '+label(id))+'"')+'</div>':'')+'</li>';}).join('');
    dialog.querySelector('.monitor-count').textContent=lineup.length+' / '+SHOWCASE_LIMIT;
    const fallback=verified.some(id=>!videos.fresh?.[id]);
    const defaults=!canLaunch()&&lineup.length===SHOWCASE_LIMIT&&canUseLineupDefaults();
    const status=defaults?t('Start with default show prep, or review Show prep to make your own choices.','\uae30\ubcf8 \uc900\ube44\ub85c \ubc14\ub85c \uc2dc\uc791\ud558\uac70\ub098, \uacf5\uc5f0 \uc900\ube44\uc5d0\uc11c \uc9c1\uc811 \uc120\ud0dd\ud560 \uc218 \uc788\uc5b4\uc694.')+(!verified.length?t(' No verified video is available for this lineup; the regular in-game show will play.',' \uc120\ud0dd\ud55c \ud300\uc758 \ud655\uc778\ub41c \uc601\uc0c1\uc774 \uc5c6\uc5b4 \uac8c\uc784\uc5d0\uc11c\ub294 \uae30\ubcf8 \uacf5\uc5f0\uc744 \uc2dc\uc791\ud574\uc694.'):''):
      !canLaunch()?t('Finish the required booking decisions to start the show.','\uc624\ub298\uc758 \ud544\uc218 \uae30\ud68d\uc744 \ub9c8\uce58\uba74 \uacf5\uc5f0\uc744 \uc2dc\uc791\ud560 \uc218 \uc788\uc5b4\uc694.'):
      awaiting?t('Play in YouTube, then return and tap Start show.','YouTube\uc5d0\uc11c \uc7ac\uc0dd\ud55c \ub4a4 SIMBAR\ub85c \ub3cc\uc544\uc640 \uacf5\uc5f0 \uc2dc\uc791\uc744 \ub204\ub974\uc138\uc694.'):
      pending?t('Checking the latest verified videos.','\ucd5c\uc2e0 \uc601\uc0c1\uc744 \ud655\uc778\ud558\uace0 \uc788\uc5b4\uc694.'):
      unverified?t('Only verified teams are included in the YouTube playlist and modelled stage.','\uacf5\uc2dd \uc601\uc0c1\uacfc \ubb34\ub300\uac00 \ud655\uc778\ub41c \ud300\ub9cc YouTube \ubaa9\ub85d\uacfc \uac8c\uc784 \ubb34\ub300\uc5d0 \ubc18\uc601\ub3fc\uc694.'):
      lineup.length&&fallback?t('Some latest uploads could not be verified. Previous video links are used for those acts.','\uc77c\ubd80 \ud300\uc758 \ucd5c\uc2e0 \uc601\uc0c1\uc744 \ud655\uc778\ud558\uc9c0 \ubabb\ud574 \uae30\uc874 \uc601\uc0c1\uc73c\ub85c \uc5f0\uacb0\ud574\uc694.'):
      lineup.length===5?t('Playlist ready in this order.','\uc120\ud0dd\ud55c \uc21c\uc11c\ub300\ub85c YouTube \uc7ac\uc0dd\ubaa9\ub85d\uc744 \uc900\ube44\ud588\uc5b4\uc694.'):
      t('Choose up to five bands.','\ucd5c\ub300 5\ud300\uc744 \uc120\ud0dd\ud574 \uc8fc\uc138\uc694.');
    dialog.querySelector('[data-showcase-status]').textContent=status;
    const link=dialog.querySelector('[data-showcase-youtube]');
    link.hidden=!url||pending;
    if(url)link.href=url;else link.removeAttribute('href');
    link.textContent=awaiting?t('Reopen on YouTube','YouTube \ub2e4\uc2dc \uc5f4\uae30'):t('Open YouTube playlist','YouTube \uc7ac\uc0dd\ubaa9\ub85d \uc5f4\uae30');
    const showcaseStart=dialog.querySelector('[data-showcase-launch]'),scheduled=dialog.querySelector('[data-monitor-scheduled]');
    showcaseStart.hidden=!lineup.length;showcaseStart.disabled=!lineup.length||(!canLaunch()&&!defaults);
    showcaseStart.textContent=defaults?t('Start with defaults','\uae30\ubcf8 \uc124\uc815\uc73c\ub85c \uacf5\uc5f0 \uc2dc\uc791'):t('Start show','\uacf5\uc5f0 \uc2dc\uc791');
    scheduled.hidden=!!lineup.length;scheduled.disabled=!canLaunch();
    dialog.querySelector('[data-monitor-prep]').hidden=canLaunch();
    const individual=dialog.querySelector('.monitor-video-fallback');
    individual.hidden=!lineup.length||pending;
    individual.querySelector('.showcase-links').innerHTML=lineup.flatMap(id=>{const href=youtubeVideoUrl(videos.videos[id]);const name=label(id);if(href)return ['<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+'</a>'];if(!name)return [];return ['<a href="https://www.youtube.com/results?search_query='+encodeURIComponent(name)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+' '+t('(Search)','(\uac80\uc0c9)')+'</a>'];}).join('');
  }
  function draw(){
    const [venue,en,ko,art,face,enLine,koLine]=owners[owner()]||owners[2];
    dialog.dataset.owner=art;
    const details=info();
    dialog.innerHTML='<header><div><span>SIMBAR / '+venue+' &nbsp; | &nbsp; DESK MONITOR</span><h2 id="showcase-title">'+esc(t(en,ko))+' '+t('booking office','\uae30\ud68d\uc2e4')+' : '+t('Stage monitor','\ubb34\ub300 \ubaa8\ub2c8\ud130')+'</h2></div><div class="monitor-header-actions"><strong class="monitor-day" data-monitor-day></strong><strong class="monitor-count"></strong><button type="button" data-action="ui:language">'+t('Korean','ENGLISH')+'</button><button type="button" data-action="lobby">'+t('Save / Lobby','\uc800\uc7a5 / \ub85c\ube44')+'</button></div></header>'+
      '<nav class="monitor-room-tabs" aria-label="'+t('Planning sections','\uae30\ud68d\uc2e4 \uba54\ub274')+'">'+button('tab',t('Lineup','\ub77c\uc778\uc5c5'),'data-room-tab="lineup"')+button('tab',t('Show prep','\uacf5\uc5f0 \uc900\ube44'),'data-room-tab="booking"')+'<button type="button" data-action="ui:staff">'+t('Staff','\uc9c1\uc6d0')+'</button><button type="button" data-action="ui:upgrades">'+t('Facilities','\uc2dc\uc124')+'</button></nav>'+
      '<div class="monitor-scene monitor-pane" data-monitor-pane="lineup"><section class="monitor-illustration"><img class="monitor-office-art" src="'+esc(asset('office/desk-'+art+'.png'))+'" alt="'+esc(t(en,ko)+' '+t('booking office','\uae30\ud68d\uc2e4'))+'"><div class="monitor-speech"><img src="'+esc(asset(face))+'" alt=""><div><strong>'+esc(t(en,ko))+'</strong><p>'+esc(t(enLine,koLine))+'</p></div></div></section>'+
      '<section class="monitor-terminal"><div class="monitor-bezel">MONITOR 01 / LIVE CUE</div><div class="monitor-search"><input data-monitor-query type="search" maxlength="70" placeholder="'+t('Name, initials or genre','\ud55c\uae00\u00b7\uc601\ubb38\u00b7\uc22b\uc790 / \ud300\uba85\u00b7\ucd08\uc131\u00b7\uc7a5\ub974')+'" aria-label="'+t('Search band name, initials or genre','\ud300\uba85\u00b7\ucd08\uc131\u00b7\uc7a5\ub974 \uac80\uc0c9')+'">'+button('clear',t('Clear','\uc9c0\uc6b0\uae30'))+'</div>'+
      '<div class="monitor-genres" role="group" aria-label="'+t('Genres','\uc7a5\ub974')+'">'+genres.map(([id,en,ko])=>button('genre',t(en,ko),'data-genre="'+id+'"')).join('')+'</div>'+
      '<p class="monitor-directory" role="status"></p><div class="monitor-results" aria-label="'+t('Available bands','\uc120\ud0dd \uac00\ub2a5\ud55c \ubc34\ub4dc')+'"></div>'+
      '<nav class="monitor-pagination" aria-label="'+t('Artist directory pages','\uc544\ud2f0\uc2a4\ud2b8 \ubaa9\ub85d \ud398\uc774\uc9c0')+'">'+button('prevPage',t('Previous','\uc774\uc804'),'data-page-control')+'<span class="monitor-page-number" data-page-control aria-live="polite"></span>'+button('nextPage',t('Next','\ub2e4\uc74c'),'data-page-control')+button('retrySearch',t('Retry','\ub2e4\uc2dc \ubd88\ub7ec\uc624\uae30'),'hidden')+'</nav><div class="monitor-cue"><h3>'+t('Set order','\uacf5\uc5f0 \uc21c\uc11c')+'</h3><ol class="monitor-slots"></ol></div></section></div>'+
      '<div class="monitor-pane monitor-booking" data-monitor-pane="booking" hidden></div><div class="monitor-pane monitor-manage" data-monitor-pane="manage" hidden></div>'+
      '<footer data-monitor-footer><p class="showcase-note" data-showcase-status role="status"></p><a data-showcase-youtube target="_blank" rel="noopener noreferrer" hidden></a><button type="button" data-monitor="tab" data-room-tab="booking" data-monitor-prep>'+t('Show prep','\uacf5\uc5f0 \uc900\ube44')+'</button><button type="button" data-monitor-scheduled data-action="launch">'+t('Start scheduled show','\uae30\ubcf8 \uacf5\uc5f0 \uc2dc\uc791')+'</button><button type="button" data-showcase-launch>'+t('Start show','\uacf5\uc5f0 \uc2dc\uc791')+'</button></footer>'+
      '<details class="monitor-video-fallback" hidden><summary>'+t('Individual video links','\uac1c\ubcc4 \uc601\uc0c1 \ub9c1\ud06c')+'</summary><div class="showcase-links"></div></details><p class="monitor-disclaimer">'+(mobile?t('Tap Play in YouTube if needed. A floating player depends on your device and YouTube settings.','\ud544\uc694\ud558\uba74 YouTube\uc5d0\uc11c \uc7ac\uc0dd\uc744 \ub204\ub974\uc138\uc694. \uc791\uc740 \ucc3d\uc740 \uae30\uae30\uc640 YouTube \uc124\uc815\uc5d0 \ub530\ub77c\uc694.')+' ':'')+t('Stage animations are fictional and do not sync to YouTube.','\uac00\uc0c1 \ubb34\ub300 \uc560\ub2c8\uba54\uc774\uc158\uc740 YouTube\uc640 \uc790\ub3d9 \ub3d9\uae30\ud654\ub418\uc9c0 \uc54a\uc544\uc694.')+'</p>';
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
    const panel=details.operation? 'manage':tab;
    for(const section of dialog.querySelectorAll('[data-monitor-pane]'))section.hidden=section.dataset.monitorPane!==panel;
    for(const trigger of dialog.querySelectorAll('[data-room-tab]'))trigger.setAttribute('aria-pressed',String(trigger.dataset.roomTab===panel));
    dialog.querySelector('[data-monitor-footer]').hidden=panel!=='lineup';
    dialog.querySelector('.monitor-disclaimer').hidden=panel!=='lineup';
    const fallback=dialog.querySelector('.monitor-video-fallback');
    fallback.hidden=panel!=='lineup'||!order().length||pending;
    if(panel==='booking'){
      const markup=booking(),signature=markup+'|'+details.ready;
      if(bookingSignature!==signature){
        const content=dialog.querySelector('.monitor-booking');
        const focus=content.contains(document.activeElement)?document.activeElement:null;
        const oldAction=focus?.dataset.action,oldPayload=focus?.dataset.payload;
        content.innerHTML=markup+'<footer><button type="button" data-action="launch" '+(canLaunch()?'':'disabled')+'>'+t('Start scheduled show','\uae30\ubcf8 \uacf5\uc5f0 \uc2dc\uc791')+'</button><button type="button" data-monitor="tab" data-room-tab="lineup">'+t('Back to lineup','\ub77c\uc778\uc5c5\uc73c\ub85c')+'</button></footer>';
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
  function changed(){awaiting=false;sessionMusic=null;result();lower();}
  dialog.addEventListener('input',event=>{if(event.target.matches('[data-monitor-query]')){const was=browsing();query=event.target.value;if(!was&&browsing()){cursors=[0];pageIndex=0;}queueSearch();}});
  dialog.addEventListener('click',event=>{
    if(event.target.closest('[data-showcase-youtube]')){
      const link=event.target.closest('[data-showcase-youtube]');
      if(link.hidden||!link.hasAttribute('href'))return;
      awaiting=true;sessionMusic=music;
      dialog.querySelector('[data-showcase-status]').textContent=t('Play in YouTube, then return and tap Start show.','YouTube\uc5d0\uc11c \uc7ac\uc0dd\ud55c \ub4a4 SIMBAR\ub85c \ub3cc\uc544\uc640 \uacf5\uc5f0 \uc2dc\uc791\uc744 \ub204\ub974\uc138\uc694.');
      link.textContent=t('Reopen on YouTube','YouTube \ub2e4\uc2dc \uc5f4\uae30');
      return;
    }
    if(event.target.closest('[data-showcase-launch]')){
      const lineup=order(),defaults=!canLaunch()&&lineup.length===SHOWCASE_LIMIT&&canUseLineupDefaults();
      if(!canLaunch()&&!defaults)return;
      if(lineup.length){const verified=sanitizeShowcase(lineup);launch(verified,showcaseMusicFor(verified,sessionMusic||music),defaults);}
      return;
    }
    const b=event.target.closest('[data-monitor]');
    if(!b)return;
    const act=b.dataset.monitor,id=b.dataset.showcaseBand,i=Number(b.dataset.pos);
    let selector='';
    if(act==='tab'){
      tab=b.dataset.roomTab==='booking'?'booking':'lineup';
      const close=info().operation?dialog.querySelector('.monitor-manage .operations-close'):null;if(close)close.click();
      update();return;
    }else if(act==='toggle'){
      const j=selected.indexOf(id);
      if(j>=0){selected.splice(j,1);picked.delete(id);}else if(selected.length<SHOWCASE_LIMIT){const entry=remote.find(r=>r.id===id);if(entry)picked.set(id,entry);if(entry||showcaseBand(id))selected.push(id);}
      changed();selector='[data-showcase-band="'+id+'"]';
    }else if(act==='prevPage'||act==='nextPage'||act==='retrySearch'){
      if(act==='prevPage'&&pageIndex>0)pageIndex--;
      if(act==='nextPage'&&canBrowseNext()){
        cursors[pageIndex+1]=nextCursor();pageIndex++;
      }
      queueSearch();return;
    }else if(act==='genre'||act==='clear'){
      if(!browsing()){cursors=[0];pageIndex=0;}
      if(act==='clear'||genreFor(query))query='';
      if(act==='genre')genre=b.dataset.genre;
      const input=dialog.querySelector('[data-monitor-query]');input.value=query;queueSearch();
      if(act==='clear')input.focus();
    }else if(act==='remove'){
      if(selected[i])picked.delete(selected.splice(i,1)[0]);changed();selector='[data-monitor-query]';
    }else if(act==='up'||act==='down'){
      const j=i+(act==='up'?-1:1);
      if(selected[i]&&selected[j])[selected[i],selected[j]]=[selected[j],selected[i]];
      changed();selector='[data-monitor="remove"][data-pos="'+j+'"]';
    }
    if(selector)dialog.querySelector(selector)?.focus({preventScroll:true});
  });
  return {
    open(){
      if(!dialog.hidden){update();return;}
      pending=true;dialog.hidden=false;draw();queueSearch();
      const token=++refreshToken;
      loadShowcaseMusic().then(data=>{
        if(token!==refreshToken)return;
        music=data;pending=false;if(!dialog.hidden){lower();update();}
      });
    },
    close(){dialog.hidden=true;stopSearch();},
    update,
    setInert(value){dialog.inert=value;},
    reset(){refreshToken++;stopSearch();picked.clear();remote=[];searchState='';cursors=[0];pageIndex=0;selected=[];query='';genre='all';tab='lineup';awaiting=false;pending=false;sessionMusic=null;lastReady=null;},
    get active(){return !dialog.hidden;},
    get externalAudio(){return awaiting;}
  };
}
