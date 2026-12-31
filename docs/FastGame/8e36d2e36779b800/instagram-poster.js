// Display only venue-approved static poster URLs from the official API.
const manifests=new WeakMap();
export function officialPosterPermalink(event){
  if(event?.posterEmbed!=='image'||event.source!==event.original)return null;
  const match=/^https:\/\/www\.instagram\.com\/[A-Za-z0-9_.]+\/p\/([A-Za-z0-9_-]+)\/$/.exec(event.original||'');
  return match?'https://www.instagram.com/p/'+match[1]+'/':null;
}
export function validPosterURL(value,now=Date.now()){
  try{
    const url=new URL(value);
    if(url.protocol!=='https:'||url.username||url.password||url.port||url.hash)return null;
    if(!/(^|\.)(cdninstagram\.com|fbcdn\.net)$/.test(url.hostname))return null;
    for(const key of url.searchParams.keys())if(/token|authorization|password|secret/i.test(key))return null;
    const hint=url.searchParams.get('oe');
    if(hint&&/^[0-9a-f]{8}$/i.test(hint)&&parseInt(hint,16)*1000<=now)return null;
    return url.href;
  }catch{return null;}
}
function loadManifest(doc){
  if(manifests.has(doc))return manifests.get(doc);
  const pending=(async()=>{
    try{
      const address=new URL('../../official-poster-urls.json',import.meta.url);
      if(address.origin!==doc.defaultView.location.origin)return null;
      const response=await doc.defaultView.fetch(address.href,{cache:'no-store',credentials:'same-origin'});
      if(!response.ok)return null;
      const data=await response.json();
      return data?.version===1&&data.posters&&typeof data.posters==='object'?data.posters:null;
    }catch{return null;}
  })();
  manifests.set(doc,pending);
  return pending;
}
export function mountInstagramPoster(host,event,t){
  const permalink=officialPosterPermalink(event);
  if(!host||!permalink||event.posterRights!=='venue-approved')return ()=>{};
  const doc=host.ownerDocument;
  const fallback=host.querySelector('a');
  let active=true,image=null;
  const restore=()=>{image?.remove();image=null;if(fallback)fallback.hidden=false;host.classList.remove('has-poster-image-only');};
  const show=(url,alternative=null)=>{
    if(!active||!url)return;
    image=doc.createElement('img');
    image.alt=t('Official concert poster','\uacf5\uc2dd \uacf5\uc5f0 \ud3ec\uc2a4\ud130');
    image.referrerPolicy='no-referrer';
    image.decoding='async';
    image.style.cssText='display:block;width:100%;height:auto;max-height:none;object-fit:contain';
    image.onload=()=>{if(active&&image?.naturalWidth&&image?.naturalHeight){if(fallback)fallback.hidden=true;host.classList.add('has-poster-image-only');}};
    image.onerror=()=>{restore();if(alternative&&alternative!==url)show(alternative);};
    host.prepend(image);image.src=url;
  };
  void loadManifest(doc).then(posters=>{
    if(!active)return;
    const code=permalink.split('/').at(-2),entry=posters?.[code];
    const fresh=entry?.permalink===permalink&&entry.media_type==='IMAGE'?validPosterURL(entry.media_url):null;
    const initial=validPosterURL(event.poster);
    show(fresh||initial,initial);
  });
  return ()=>{active=false;if(image){image.onload=null;image.onerror=null;}restore();};
}
