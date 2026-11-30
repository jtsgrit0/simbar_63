import {SHOWCASE_BANDS,SHOWCASE_LIMIT,sanitizeShowcase,showcaseBand,youtubeVideoUrl,showcaseYoutubeUrl} from './showcase.js';
import {SHOWCASE_MUSIC,loadShowcaseMusic,showcaseMusicFor} from './showcase-music.js';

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
export function createShowcaseDesk({host,t,asset,owner,canLaunch,launch}){
  const dialog=document.createElement('dialog');
  dialog.className='showcase-dialog showcase-monitor';
  dialog.setAttribute('aria-labelledby','showcase-title');
  host.append(dialog);
  const apple=isAppleMobile(),mobile=apple||navigator.userAgentData?.platform==='Android'||/\bAndroid\b/i.test(navigator.userAgent);
  let selected=[],genre='all',query='',awaiting=false,pending=false,music=SHOWCASE_MUSIC,sessionMusic=null,refreshToken=0;
  const order=()=>sanitizeShowcase(selected);
  const label=id=>{const b=showcaseBand(id);return b?t(b.en,b.ko):'';};
  const button=(kind,label,extra='')=>'<button type="button" data-monitor="'+kind+'" '+extra+'>'+label+'</button>';
  function result(){
    const fromQuery=genreFor(query),filter=fromQuery||genre,q=key(query);
    const hits=SHOWCASE_BANDS.filter(b=>(filter==='all'||filter===genreOf(b))&&(!q||fromQuery||[key(b.en),key(b.ko),initials(b.ko)].some(v=>v.includes(q))));
    const tabs=dialog.querySelectorAll('[data-genre]');
    for(const tab of tabs)tab.setAttribute('aria-pressed',tab.dataset.genre===filter);
    dialog.querySelector('.monitor-results').innerHTML=hits.length?hits.map(b=>{
      const i=selected.indexOf(b.id),marked=i>=0;
      return button('toggle','<span>'+esc(t(b.en,b.ko))+'</span><b aria-hidden="true">'+(marked?i+1:'+')+'</b>','data-showcase-band="'+b.id+'" aria-pressed="'+marked+'" '+(!marked&&selected.length>=SHOWCASE_LIMIT?'disabled':''));
    }).join(''):'<p>'+t('No verified lineup matches. Try another genre or name.','\ud574\ub2f9 \uc870\uac74\uc5d0 \ub9de\ub294 \ud655\uc778\ub41c \ud300\uc774 \uc5c6\uc5b4\uc694. \ub2e4\ub978 \uc7a5\ub974\ub098 \ud300\uba85\uc744 \uac80\uc0c9\ud574 \ubcf4\uc138\uc694.')+'</p>';
  }
  function lower(){
    const lineup=order(),current=sessionMusic||music,videos=showcaseMusicFor(lineup,current),url=showcaseYoutubeUrl(lineup,videos);
    dialog.querySelector('.monitor-slots').innerHTML=Array.from({length:SHOWCASE_LIMIT},(_,i)=>{const id=lineup[i];return '<li><small>0'+(i+1)+'</small><strong title="'+esc(id?label(id):'')+'">'+(id?esc(label(id)):t('Open slot','\ube48 \uc790\ub9ac'))+'</strong>'+(id?'<div class="monitor-edits">'+button('up','&#9664;','data-pos="'+i+'" aria-label="'+esc(t('Move earlier','\uc55e\uc73c\ub85c'))+'" '+(i===0?'disabled':''))+button('down','&#9654;','data-pos="'+i+'" aria-label="'+esc(t('Move later','\ub4a4\ub85c'))+'" '+(i===lineup.length-1?'disabled':''))+button('remove','&times;','data-pos="'+i+'" aria-label="'+esc(t('Remove','\uc81c\uc678')+' '+label(id))+'"')+'</div>':'')+'</li>';}).join('');
    dialog.querySelector('.monitor-count').textContent=lineup.length+' / '+SHOWCASE_LIMIT;
    const fallback=lineup.some(id=>!videos.fresh?.[id]);
    const status=!canLaunch()?t('Finish the required booking decisions to start the show.','\uc624\ub298\uc758 \ud544\uc218 \uae30\ud68d\uc744 \ub9c8\uce58\uba74 \uacf5\uc5f0\uc744 \uc2dc\uc791\ud560 \uc218 \uc788\uc5b4\uc694.'):
      awaiting?t('Play in YouTube, then return and tap Start show.','YouTube\uc5d0\uc11c \uc7ac\uc0dd\ud55c \ub4a4 SIMBAR\ub85c \ub3cc\uc544\uc640 \uacf5\uc5f0 \uc2dc\uc791\uc744 \ub204\ub974\uc138\uc694.'):
      pending?t('Checking the latest verified videos.','\ucd5c\uc2e0 \uc601\uc0c1\uc744 \ud655\uc778\ud558\uace0 \uc788\uc5b4\uc694.'):
      lineup.length&&fallback?t('Some latest uploads could not be verified. Previous video links are used for those acts.','\uc77c\ubd80 \ud300\uc758 \ucd5c\uc2e0 \uc601\uc0c1\uc744 \ud655\uc778\ud558\uc9c0 \ubabb\ud574 \uae30\uc874 \uc601\uc0c1\uc73c\ub85c \uc5f0\uacb0\ud574\uc694.'):
      lineup.length===5?t('Playlist ready in this order.','\uc120\ud0dd\ud55c \uc21c\uc11c\ub300\ub85c YouTube \uc7ac\uc0dd\ubaa9\ub85d\uc744 \uc900\ube44\ud588\uc5b4\uc694.'):
      t('Choose up to five bands.','\ucd5c\ub300 5\ud300\uc744 \uc120\ud0dd\ud574 \uc8fc\uc138\uc694.');
    dialog.querySelector('[data-showcase-status]').textContent=status;
    const link=dialog.querySelector('[data-showcase-youtube]');
    link.hidden=!url||pending;
    if(url)link.href=url;else link.removeAttribute('href');
    link.textContent=awaiting?t('Reopen on YouTube','YouTube \ub2e4\uc2dc \uc5f4\uae30'):t('Open YouTube playlist','YouTube \uc7ac\uc0dd\ubaa9\ub85d \uc5f4\uae30');
    dialog.querySelector('[data-showcase-launch]').disabled=!lineup.length||!canLaunch();
    const individual=dialog.querySelector('.monitor-video-fallback');
    individual.hidden=!lineup.length||pending;
    individual.querySelector('.showcase-links').innerHTML=lineup.flatMap(id=>{const href=youtubeVideoUrl(videos.videos[id]);return href?['<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+esc(label(id))+'</a>']:[];}).join('');
  }
  function draw(){
    const [venue,en,ko,art,face,enLine,koLine]=owners[owner()]||owners[2];
    dialog.dataset.owner=art;
    dialog.innerHTML='<header><div><span>SIMBAR / '+venue+' &nbsp; | &nbsp; DESK MONITOR</span><h2 id="showcase-title">'+esc(t(en,ko))+' '+t('booking office','\uae30\ud68d\uc2e4')+' : '+t('Stage monitor','\ubb34\ub300 \ubaa8\ub2c8\ud130')+'</h2></div><div class="monitor-header-actions"><strong class="monitor-count"></strong><button type="button" data-showcase-close autofocus aria-label="'+t('Close','\ub2eb\uae30')+'">&times;</button></div></header>'+
      '<div class="monitor-scene"><section class="monitor-illustration"><img class="monitor-office-art" src="'+esc(asset('office/desk-'+art+'.png'))+'" alt="'+esc(t(en,ko)+' '+t('booking office','\uae30\ud68d\uc2e4'))+'"><div class="monitor-speech"><img src="'+esc(asset(face))+'" alt=""><div><strong>'+esc(t(en,ko))+'</strong><p>'+esc(t(enLine,koLine))+'</p></div></div></section>'+
      '<section class="monitor-terminal"><div class="monitor-bezel">MONITOR 01 / LIVE CUE</div><div class="monitor-search"><input data-monitor-query type="search" maxlength="70" placeholder="'+t('Name, initials or genre','\ud55c\uae00\u00b7\uc601\ubb38\u00b7\uc22b\uc790 / \ud300\uba85\u00b7\ucd08\uc131\u00b7\uc7a5\ub974')+'" aria-label="'+t('Search band name, initials or genre','\ud300\uba85\u00b7\ucd08\uc131\u00b7\uc7a5\ub974 \uac80\uc0c9')+'">'+button('clear',t('Clear','\uc9c0\uc6b0\uae30'))+'</div>'+
      '<div class="monitor-genres" role="group" aria-label="'+t('Genres','\uc7a5\ub974')+'">'+genres.map(([id,en,ko])=>button('genre',t(en,ko),'data-genre="'+id+'"')).join('')+'</div>'+
      '<div class="monitor-results" aria-label="'+t('Available bands','\uc120\ud0dd \uac00\ub2a5\ud55c \ubc34\ub4dc')+'"></div><div class="monitor-cue"><h3>'+t('Set order','\uacf5\uc5f0 \uc21c\uc11c')+'</h3><ol class="monitor-slots"></ol></div></section></div>'+
      '<footer><p class="showcase-note" data-showcase-status role="status"></p><a data-showcase-youtube target="_blank" rel="noopener noreferrer" hidden></a><button type="button" data-showcase-launch>'+t('Start show','\uacf5\uc5f0 \uc2dc\uc791')+'</button></footer>'+
      '<details class="monitor-video-fallback" hidden><summary>'+t('Individual video links','\uac1c\ubcc4 \uc601\uc0c1 \ub9c1\ud06c')+'</summary><div class="showcase-links"></div></details><p class="monitor-disclaimer">'+(mobile?t('Tap Play in YouTube if needed. A floating player depends on your device and YouTube settings.','\ud544\uc694\ud558\uba74 YouTube\uc5d0\uc11c \uc7ac\uc0dd\uc744 \ub204\ub974\uc138\uc694. \uc791\uc740 \ucc3d\uc740 \uae30\uae30\uc640 YouTube \uc124\uc815\uc5d0 \ub530\ub77c\uc694.')+' ':'')+t('Stage animations are fictional and do not sync to YouTube.','\uac00\uc0c1 \ubb34\ub300 \uc560\ub2c8\uba54\uc774\uc158\uc740 YouTube\uc640 \uc790\ub3d9 \ub3d9\uae30\ud654\ub418\uc9c0 \uc54a\uc544\uc694.')+'</p>';
    dialog.querySelector('[data-monitor-query]').value=query;
    result();lower();
  }
  function changed(){awaiting=false;sessionMusic=null;result();lower();}
  dialog.addEventListener('input',event=>{if(event.target.matches('[data-monitor-query]')){query=event.target.value;result();}});
  dialog.addEventListener('click',event=>{
    if(event.target.closest('[data-showcase-close]')){dialog.close();return;}
    if(event.target.closest('[data-showcase-youtube]')){
      const link=event.target.closest('[data-showcase-youtube]');
      if(link.hidden||!link.hasAttribute('href'))return;
      awaiting=true;sessionMusic=music;
      dialog.querySelector('[data-showcase-status]').textContent=t('Play in YouTube, then return and tap Start show.','YouTube\uc5d0\uc11c \uc7ac\uc0dd\ud55c \ub4a4 SIMBAR\ub85c \ub3cc\uc544\uc640 \uacf5\uc5f0 \uc2dc\uc791\uc744 \ub204\ub974\uc138\uc694.');
      link.textContent=t('Reopen on YouTube','YouTube \ub2e4\uc2dc \uc5f4\uae30');
      return;
    }
    if(event.target.closest('[data-showcase-launch]')){
      if(!canLaunch())return;
      const lineup=order();
      if(lineup.length&&launch(lineup,showcaseMusicFor(lineup,sessionMusic||music))?.success)dialog.close();
      return;
    }
    const b=event.target.closest('[data-monitor]');
    if(!b)return;
    const act=b.dataset.monitor,id=b.dataset.showcaseBand,i=Number(b.dataset.pos);
    let selector='';
    if(act==='toggle'){
      const j=selected.indexOf(id);
      if(j>=0)selected.splice(j,1);else if(selected.length<SHOWCASE_LIMIT)selected.push(id);
      changed();selector='[data-showcase-band="'+id+'"]';
    }else if(act==='genre'||act==='clear'){
      if(act==='clear'||genreFor(query))query='';
      if(act==='genre')genre=b.dataset.genre;
      const input=dialog.querySelector('[data-monitor-query]');input.value=query;result();
      if(act==='clear')input.focus();
    }else if(act==='remove'){
      if(selected[i])selected.splice(i,1);changed();selector='[data-monitor-query]';
    }else if(act==='up'||act==='down'){
      const j=i+(act==='up'?-1:1);
      if(selected[i]&&selected[j])[selected[i],selected[j]]=[selected[j],selected[i]];
      changed();selector='[data-monitor="remove"][data-pos="'+j+'"]';
    }
    if(selector)dialog.querySelector(selector)?.focus({preventScroll:true});
  });
  return {
    open(){
      if(dialog.open)return;
      pending=true;draw();dialog.showModal();
      const token=++refreshToken;
      loadShowcaseMusic().then(data=>{
        if(token!==refreshToken)return;
        music=data;pending=false;if(dialog.open)lower();
      });
    },
    close(){if(dialog.open)dialog.close();},
    reset(){refreshToken++;selected=[];query='';genre='all';awaiting=false;pending=false;sessionMusic=null;},
    get active(){return dialog.open;}
  };
}
