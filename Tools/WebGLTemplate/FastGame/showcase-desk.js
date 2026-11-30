import {SHOWCASE_BANDS,sanitizeShowcase,showcaseBand,youtubeVideoUrl,showcaseYoutubeUrl} from './showcase.js';
import {SHOWCASE_MUSIC} from './showcase-music.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export function createShowcaseDesk({host,t,canLaunch,launch}){
  const dialog=document.createElement('dialog');
  dialog.className='showcase-dialog';
  dialog.setAttribute('aria-labelledby','showcase-title');
  host.append(dialog);
  let selection=new Set(SHOWCASE_BANDS.map(band=>band.id));
  const order=()=>sanitizeShowcase(SHOWCASE_BANDS.map(b=>b.id).filter(id=>selection.has(id)));
  function draw(){
    const lineup=order(),ready=!!canLaunch(),url=showcaseYoutubeUrl(lineup,SHOWCASE_MUSIC);
    const direct=lineup.length>1;
    const links=lineup.flatMap(id=>{const video=youtubeVideoUrl(SHOWCASE_MUSIC.videos[id]),band=showcaseBand(id);return video&&band?['<a href="'+esc(video)+'" target="_blank" rel="noopener noreferrer">'+esc(t(band.en,band.ko))+'</a>']:[];});
    dialog.innerHTML='<header><div><span>SIMBAR / LIVE LINEUP</span><h2 id="showcase-title">'+t('Choose tonight\'s bands','\uc624\ub298\uc758 \uacf5\uc5f0 \ub77c\uc778\uc5c5')+'</h2></div>'+
      '<button type="button" data-showcase-close autofocus aria-label="'+t('Close','\ub2eb\uae30')+'">&times;</button></header>'+
      '<p>'+t('Select up to five bands. Stage sets follow the order below.','\ucd5c\ub300 5\ud300\uc744 \uace0\ub974\uc138\uc694. \uacf5\uc5f0\uc740 \uc544\ub798 \uc21c\uc11c\ub300\ub85c \uc9c4\ud589\ub3fc\uc694.')+'</p>'+
      '<fieldset aria-label="'+t('Band selection','\ubc34\ub4dc \uc120\ud0dd')+'">'+SHOWCASE_BANDS.map(b=>'<label><input type="checkbox" data-showcase-band="'+b.id+'" '+(selection.has(b.id)?'checked':'')+'><span>'+esc(t(b.en,b.ko))+'</span><small>'+String(SHOWCASE_BANDS.indexOf(b)+1).padStart(2,'0')+'</small></label>').join('')+'</fieldset>'+
      '<p class="showcase-note" role="status">'+t('Play YouTube in the new tab, then return here to start the show. Stage sets do not sync to YouTube. On iPad, switching tabs may pause audio.','\uc0c8 \ud0ed\uc5d0\uc11c YouTube\ub97c \uc7ac\uc0dd\ud55c \ub4a4 \ub3cc\uc544\uc640 \uacf5\uc5f0\uc744 \uc2dc\uc791\ud558\uc138\uc694. \ubb34\ub300\ub294 \uc74c\uc545\uacfc \uc790\ub3d9\uc73c\ub85c \ub9de\ucdb0\uc9c0\uc9c0 \uc54a\uc73c\uba70, iPad\uc5d0\uc11c\ub294 \ud0ed \uc804\ud658 \uc2dc \uc74c\uc545\uc774 \uba48\ucd9c \uc218 \uc788\uc5b4\uc694.')+'</p>'+
      '<p class="showcase-note">'+t('Stage characters are fictional interpretations of the concepts and may differ from actual band members.','\ubb34\ub300 \uce90\ub9ad\ud130\ub294 \uc2dc\uc548\uc744 \ubc14\ud0d5\uc73c\ub85c \ub9cc\ub4e0 \uac00\uc0c1 \uc5f0\ucd9c\uc774\uba70 \uc2e4\uc81c \uba64\ubc84 \uad6c\uc131\uacfc \ub2e4\ub97c \uc218 \uc788\uc2b5\ub2c8\ub2e4.')+'</p>'+
      (!ready?'<p class="showcase-note">'+t('Finish the required booking decisions before starting a show.','\uae30\ud68d\uc2e4\uc5d0\uc11c \uc624\ub298\uc758 \ud544\uc218 \uacb0\uc815\uc744 \ub9c8\uccd0\uc57c \uacf5\uc5f0\uc744 \uc2dc\uc791\ud560 \uc218 \uc788\uc5b4\uc694.')+'</p>':'')+
      '<footer>'+(url?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+(direct?t('Open YouTube playlist','YouTube \uc7ac\uc0dd\ubaa9\ub85d \uc5f4\uae30'):t('Open YouTube video','YouTube \uc601\uc0c1 \uc5f4\uae30'))+'</a>':'')+
      '<button type="button" data-showcase-launch '+(lineup.length&&ready?'':'disabled')+'>'+t('Start show','\uacf5\uc5f0 \uc2dc\uc791')+'</button></footer>'+
      (links.length>1?'<details><summary>'+t('Individual video links','\uac1c\ubcc4 \uc601\uc0c1 \ub9c1\ud06c')+'</summary><div class="showcase-links">'+links.join('')+'</div></details>':'');
  }
  dialog.addEventListener('change',event=>{
    const input=event.target.closest('[data-showcase-band]');
    if(!input)return;
    if(input.checked)selection.add(input.dataset.showcaseBand);else selection.delete(input.dataset.showcaseBand);
    draw();
    dialog.querySelector('[data-showcase-band="'+input.dataset.showcaseBand+'"]').focus();
  });
  dialog.addEventListener('click',event=>{
    if(event.target.closest('[data-showcase-close]')){dialog.close();return;}
    if(!event.target.closest('[data-showcase-launch]')||!canLaunch())return;
    const lineup=order();
    if(lineup.length&&launch(lineup)?.success)dialog.close();
  });
  return {
    open(){if(dialog.open)return;draw();dialog.showModal();},
    close(){if(dialog.open)dialog.close();},
    reset(){selection=new Set(SHOWCASE_BANDS.map(band=>band.id));},
    get active(){return dialog.open;}
  };
}

