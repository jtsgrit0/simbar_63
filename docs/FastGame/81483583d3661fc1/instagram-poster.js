// A public, photo-only official Instagram oEmbed. Never inject supplied HTML.
const origin='https://www.instagram.com';
const loaders=new WeakMap();
export function officialPosterPermalink(event){
  if(event?.posterEmbed!=='image'||event.source!==event.original)return null;
  const match=/^https:\/\/www\.instagram\.com\/[A-Za-z0-9_.]+\/p\/([A-Za-z0-9_-]+)\/$/.exec(event.original||'');
  return match?origin+'/p/'+match[1]+'/?utm_source=ig_embed&utm_campaign=loading':null;
}
function loadInstagram(doc){
  const win=doc.defaultView;
  if(win.instgrm?.Embeds?.process)return Promise.resolve(win.instgrm.Embeds);
  if(loaders.has(doc))return loaders.get(doc);
  const pending=new Promise((resolve,reject)=>{
    const script=doc.createElement('script');
    let done=false;
    const finish=ok=>{
      if(done)return;done=true;win.clearTimeout(timer);
      if(ok&&win.instgrm?.Embeds?.process)resolve(win.instgrm.Embeds);
      else{script.remove();reject(new Error('Instagram embed unavailable'));}
    };
    const timer=win.setTimeout(()=>finish(false),10000);
    script.async=true;script.src=origin+'/embed.js';
    script.onload=()=>finish(true);script.onerror=()=>finish(false);
    doc.head.append(script);
  });
  loaders.set(doc,pending);
  pending.catch(()=>loaders.delete(doc));
  return pending;
}
export function mountInstagramPoster(host,event,t){
  const permalink=officialPosterPermalink(event);
  if(!host||!permalink)return ()=>{};
  const doc=host.ownerDocument,win=doc.defaultView;
  const wrap=doc.createElement('div');
  wrap.className='schedule-poster-embed';
  const block=doc.createElement('blockquote');
  block.className='instagram-media';
  block.setAttribute('data-instgrm-permalink',permalink);
  block.setAttribute('data-instgrm-version','14');
  // The official iframe owns the media, attribution and responsive height.
  block.style.cssText='background:#fff;border:0;margin:0 auto;min-width:326px;max-width:540px;width:100%;box-sizing:border-box';
  const anchor=doc.createElement('a');
  anchor.href=event.original;anchor.target='_blank';anchor.rel='noopener noreferrer';
  anchor.textContent=t('View original poster on Instagram','\uacf5\uc2dd Instagram \ud3ec\uc2a4\ud130 \ubcf4\uae30');
  block.append(anchor);wrap.append(block);host.prepend(wrap);
  let disposed=false,timer=null,resizeObserver=null;
  const fallback=()=>{
    if(disposed||!host.isConnected)return;
    // This is Instagram's public post embed route, not an image/CDN URL.
    wrap.replaceChildren();
    const iframe=doc.createElement('iframe');
    iframe.title=t('Official Instagram poster','Instagram');
    iframe.src=permalink.split('?')[0]+'embed/';
    iframe.loading='lazy';
    iframe.referrerPolicy='strict-origin-when-cross-origin';
    iframe.style.cssText='display:block;border:0;min-width:326px;max-width:540px;width:100%';
    const fit=()=>{iframe.height=String(Math.ceil(Math.min(540,Math.max(326,wrap.clientWidth))*1.25+145));};
    fit();
    if(typeof win.ResizeObserver==='function'){resizeObserver=new win.ResizeObserver(fit);resizeObserver.observe(wrap);}
    iframe.addEventListener('error',()=>{if(!disposed){wrap.remove();host.classList.remove('has-instagram-poster');resizeObserver?.disconnect();}},{once:true});
    wrap.append(iframe);
  };
  host.classList.add('has-instagram-poster');
  void loadInstagram(doc).then(embeds=>{
    if(disposed||!host.isConnected)return;
    embeds.process();
    timer=win.setTimeout(()=>{
      if(!wrap.querySelector('iframe'))fallback();
    },12000);
  }).catch(fallback);
  return ()=>{
    disposed=true;win.clearTimeout(timer);resizeObserver?.disconnect();wrap.remove();
    host.classList.remove('has-instagram-poster');
  };
}
