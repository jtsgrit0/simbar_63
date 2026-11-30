import {SHOWCASE_BANDS,SHOWCASE_LIMIT,sanitizeShowcase,showcaseBand,youtubeVideoUrl,showcaseYoutubeUrl} from './showcase.js';
import {SHOWCASE_MUSIC} from './showcase-music.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export const isAppleMobile=()=>/iPhone|iPod|iPad/i.test(navigator.userAgent)
  ||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
export function createShowcaseDesk({host,t,canLaunch,launch}){
  const dialog=document.createElement('dialog');
  dialog.className='showcase-dialog';
  dialog.setAttribute('aria-labelledby','showcase-title');
  host.append(dialog);
  const android=navigator.userAgentData?.platform==='Android'||/\bAndroid\b/i.test(navigator.userAgent);
  const appleMobile=isAppleMobile(),mobileHandoff=android||appleMobile;
  const initialSelection=()=>new Set(SHOWCASE_BANDS.slice(0,SHOWCASE_LIMIT).map(band=>band.id));
  let selection=initialSelection();
  let awaitingReturn=false;
  const order=()=>sanitizeShowcase(SHOWCASE_BANDS.map(b=>b.id).filter(id=>selection.has(id)));
  const mobileStart=()=>t('Start with YouTube','YouTube\uc640 \ud568\uaed8 \uc2dc\uc791');
  const mobileReopen=()=>t('Reopen on YouTube','YouTube \ub2e4\uc2dc \uc5f4\uae30');
  const appleHint=()=>awaitingReturn
    ?t('Back in SIMBAR with the small YouTube player? Tap Start show. You can still start if the small window did not appear.','\uc791\uc740 YouTube \ucc3d\uc774 \ub72c \uc0c1\ud0dc\ub85c \ub3cc\uc544\uc654\ub2e4\uba74 \uacf5\uc5f0 \uc2dc\uc791\uc744 \ub204\ub974\uc138\uc694. \uc791\uc740 \ucc3d\uc774 \ub728\uc9c0 \uc54a\uc544\ub3c4 \uacf5\uc5f0\uc740 \uc2dc\uc791\ud560 \uc218 \uc788\uc5b4\uc694.')
    :t('Play in the YouTube app, then switch back to this SIMBAR tab. Music videos need YouTube Premium and Picture in Picture enabled.','YouTube \uc571\uc5d0\uc11c \uc7ac\uc0dd\ud55c \ub4a4 \uc774 SIMBAR \ud0ed\uc73c\ub85c \ub3cc\uc544\uc624\uc138\uc694. \uc74c\uc545 \uc601\uc0c1\uc740 YouTube Premium\uacfc \ud654\uba74 \uc18d \ud654\uba74 \uc124\uc815\uc774 \ud544\uc694\ud574\uc694.');
  const androidHint=()=>awaitingReturn
    ?t('Play the video in YouTube, then return to SIMBAR and tap Start show. The timer has not started. If no floating player appears, you can still start the show.','YouTube\uc5d0\uc11c \uc7ac\uc0dd\ud55c \ub4a4 SIMBAR\ub85c \ub3cc\uc544\uc640 \u2018\uacf5\uc5f0 \uc2dc\uc791\u2019\uc744 \ub204\ub974\uc138\uc694. \ud0c0\uc774\uba38\ub294 \uc544\uc9c1 \uc2dc\uc791\ub418\uc9c0 \uc54a\uc558\uc5b4\uc694. \uc791\uc740 \ucc3d\uc774 \ub728\uc9c0 \uc54a\uc544\ub3c4 \uacf5\uc5f0\uc744 \uc2dc\uc791\ud560 \uc218 \uc788\uc5b4\uc694.')
    :t('Play YouTube, then switch back to SIMBAR. On supported devices the video can keep playing in a small window. Stage sets do not sync to YouTube.','YouTube\uc5d0\uc11c \uc7ac\uc0dd\ud55c \ub4a4 SIMBAR\ub85c \ub3cc\uc544\uc624\uc138\uc694. \uc9c0\uc6d0\ub418\ub294 \uae30\uae30\uc5d0\uc11c\ub294 \uc601\uc0c1\uc774 \uc791\uc740 \ucc3d\uc73c\ub85c \uc774\uc5b4\uc9c8 \uc218 \uc788\uc5b4\uc694. \ubb34\ub300\uc640 \uc74c\uc545\uc740 \uc790\ub3d9\uc73c\ub85c \ub9de\ucdb0\uc9c0\uc9c0 \uc54a\uc544\uc694.');
  function draw(){
    const lineup=order(),ready=!!canLaunch(),url=showcaseYoutubeUrl(lineup,SHOWCASE_MUSIC);
    const direct=lineup.length>1,atLimit=lineup.length>=SHOWCASE_LIMIT;
    const links=lineup.flatMap(id=>{const video=youtubeVideoUrl(SHOWCASE_MUSIC.videos[id]),band=showcaseBand(id);return video&&band?['<a href="'+esc(video)+'" target="_blank" rel="noopener noreferrer">'+esc(t(band.en,band.ko))+'</a>']:[];});
    dialog.innerHTML='<header><div><span>SIMBAR / LIVE LINEUP</span><h2 id="showcase-title">'+t('Choose tonight\'s bands','\uc624\ub298\uc758 \uacf5\uc5f0 \ub77c\uc778\uc5c5')+'</h2></div>'+
      '<button type="button" data-showcase-close autofocus aria-label="'+t('Close','\ub2eb\uae30')+'">&times;</button></header>'+
      '<p>'+t('Select up to five bands. Stage sets follow the order below.','\ucd5c\ub300 5\ud300\uc744 \uace0\ub974\uc138\uc694. \uacf5\uc5f0\uc740 \uc544\ub798 \uc21c\uc11c\ub300\ub85c \uc9c4\ud589\ub3fc\uc694.')+'</p>'+
      '<p class="showcase-count"><strong>'+lineup.length+' / '+SHOWCASE_LIMIT+'</strong> '+(atLimit?t('Deselect a band to choose another.','\ub2e4\ub978 \ud300\uc744 \uace0\ub974\ub824\uba74 \uba3c\uc800 \ud55c \ud300\uc744 \ud574\uc81c\ud558\uc138\uc694.'):'')+'</p>'+
      '<fieldset aria-label="'+t('Band selection','\ubc34\ub4dc \uc120\ud0dd')+'">'+SHOWCASE_BANDS.map(b=>'<label><input type="checkbox" data-showcase-band="'+b.id+'" '+(selection.has(b.id)?'checked':atLimit?'disabled':'')+'><span>'+esc(t(b.en,b.ko))+'</span><small>'+String(SHOWCASE_BANDS.indexOf(b)+1).padStart(2,'0')+'</small></label>').join('')+'</fieldset>'+
      '<p class="showcase-note" data-showcase-status role="status">'+(appleMobile?appleHint():android?androidHint():t('Play YouTube in the new tab, then return here to start the show. Stage sets do not sync to YouTube.','\uc0c8 \ud0ed\uc5d0\uc11c YouTube\ub97c \uc7ac\uc0dd\ud55c \ub4a4 \ub3cc\uc544\uc640 \uacf5\uc5f0\uc744 \uc2dc\uc791\ud558\uc138\uc694. \ubb34\ub300\uc640 \uc74c\uc545\uc740 \uc790\ub3d9\uc73c\ub85c \ub9de\ucdb0\uc9c0\uc9c0 \uc54a\uc544\uc694.'))+'</p>'+
      '<p class="showcase-note">'+t('Stage characters are fictional. A band name identifies the linked video, not an official collaboration.','\ubb34\ub300 \uce90\ub9ad\ud130\ub294 \uac00\uc0c1\uc785\ub2c8\ub2e4. \ubc34\ub4dc\uba85\uc740 \uc5f0\uacb0\ub41c \uc601\uc0c1\uc744 \uac00\ub9ac\ud0a4\uba70, \uacf5\uc2dd \ud611\uc5c5\uc744 \ub73b\ud558\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4.')+'</p>'+
      (!ready?'<p class="showcase-note">'+t('Finish the required booking decisions before starting a show.','\uae30\ud68d\uc2e4\uc5d0\uc11c \uc624\ub298\uc758 \ud544\uc218 \uacb0\uc815\uc744 \ub9c8\uccd0\uc57c \uacf5\uc5f0\uc744 \uc2dc\uc791\ud560 \uc218 \uc788\uc5b4\uc694.')+'</p>':'')+
      '<footer>'+(url?'<a data-showcase-youtube href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+(mobileHandoff?(awaitingReturn?mobileReopen():mobileStart()):direct?t('Open YouTube playlist','YouTube \uc7ac\uc0dd\ubaa9\ub85d \uc5f4\uae30'):t('Open YouTube video','YouTube \uc601\uc0c1 \uc5f4\uae30'))+'</a>':'')+
      '<button type="button" data-showcase-launch '+(lineup.length&&ready?'':'disabled')+'>'+t('Start show','\uacf5\uc5f0 \uc2dc\uc791')+'</button></footer>'+
      (links.length>1?'<details><summary>'+t('Individual video links','\uac1c\ubcc4 \uc601\uc0c1 \ub9c1\ud06c')+'</summary><div class="showcase-links">'+links.join('')+'</div></details>':'');
  }
  dialog.addEventListener('change',event=>{
    const input=event.target.closest('[data-showcase-band]');
    if(!input)return;
    awaitingReturn=false;
    if(input.checked){
      if(selection.size>=SHOWCASE_LIMIT&&!selection.has(input.dataset.showcaseBand)){draw();return;}
      selection.add(input.dataset.showcaseBand);
    }else selection.delete(input.dataset.showcaseBand);
    draw();
    dialog.querySelector('[data-showcase-band="'+input.dataset.showcaseBand+'"]').focus();
  });
  dialog.addEventListener('click',event=>{
    if(event.target.closest('[data-showcase-close]')){dialog.close();return;}
    const youtube=event.target.closest('[data-showcase-youtube]');
    if(youtube&&mobileHandoff){
      awaitingReturn=true;
      dialog.querySelector('[data-showcase-status]').textContent=appleMobile?appleHint():androidHint();
      youtube.textContent=mobileReopen();
      // Keep the actual link click so the OS or browser can handle the URL.
      return;
    }
    if(!event.target.closest('[data-showcase-launch]')||!canLaunch())return;
    const lineup=order();
    if(lineup.length&&launch(lineup)?.success)dialog.close();
  });
  return {
    open(){if(dialog.open)return;draw();dialog.showModal();},
    close(){if(dialog.open)dialog.close();},
    reset(){selection=initialSelection();awaitingReturn=false;},
    get active(){return dialog.open;}
  };
}

