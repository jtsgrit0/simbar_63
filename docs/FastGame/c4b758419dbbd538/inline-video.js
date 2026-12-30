const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(id);
export const watchUrl=id=>validId(id)?'https://www.youtube.com/watch?v='+id:null;

export function inlineVideoGeometry(width,height){
  if(width<460||height<316||width<height)return null;
  const inset=width<=1100||height<=500?6:8;
  const compact=height<=500,micro=height<378;
  const playerWidth=Math.min(356,Math.max(200,Math.floor(width*.43)));
  const playerHeight=200;
  const top=micro?6:compact?40:Math.max(58,Math.min(76,Math.round(height*.092)+inset+4));
  const footerHeight=micro?18:22;
  const tileHeight=micro?34:compact?40:Math.min(112,Math.max(74,Math.round(height*.17)));
  const remaining=height-top-playerHeight-footerHeight-inset*2-tileHeight-4;
  if(remaining<(micro?34:48))return null;
  return{width:playerWidth,height:playerHeight,top,inset,footerHeight,tileHeight,compact,micro};
}

export function embedUrl(id,origin){
  if(!validId(id))return null;
  const url=new URL('https://www.youtube.com/embed/'+id);
  url.searchParams.set('autoplay','0');
  url.searchParams.set('playsinline','1');
  url.searchParams.set('controls','1');
  if(/^https?:\/\//.test(origin))url.searchParams.set('origin',origin);
  return url.href;
}

export function createInlineVideo({host,t,onchange=()=>{}}){
  const doc=host.ownerDocument;
  const root=doc.createElement('section');
  root.className='inline-video-dock';
  root.hidden=true;
  root.setAttribute('aria-label','YouTube');
  const viewport=doc.createElement('div');
  viewport.className='inline-video-viewport';
  const open=doc.createElement('button');
  open.type='button';
  open.className='inline-video-open';
  const heading=doc.createElement('strong'),help=doc.createElement('small');
  open.append(heading,help);
  viewport.append(open);
  const foot=doc.createElement('div');
  foot.className='inline-video-footer';
  const title=doc.createElement('span');
  const external=doc.createElement('a');
  external.target='_blank';
  external.rel='noopener noreferrer';
  foot.append(title,external);
  root.append(viewport,foot);
  host.append(root);
  let frame=null,loadedId=null,items=[],active=false,geometry=null,session=null,current=null;
  const clearFrame=()=>{
    if(frame){frame.remove();frame=null;}
    loadedId=null;
    open.hidden=false;
  };
  const syncText=()=>{
    root.setAttribute('aria-label',t('In-game YouTube video','\uc778\uac8c\uc784 YouTube \uc601\uc0c1'));
    heading.textContent=t('Load video','\uc601\uc0c1 \ubd88\ub7ec\uc624\uae30');
    help.textContent=t('Then press Play in YouTube','YouTube \uc7ac\uc0dd \ubc84\ud2bc\uc744 \ub20c\ub7ec\uc8fc\uc138\uc694');
    title.textContent=current?.name||'';
    title.title=current?.name||'';
    external.textContent=t('Open externally','\uc678\ubd80\uc5d0\uc11c \uc5f4\uae30');
    if(current){external.href=watchUrl(current.videoId);external.hidden=false;}
    else{external.removeAttribute('href');external.hidden=true;}
  };
  const layout=()=>{
    geometry=inlineVideoGeometry(host.clientWidth,host.clientHeight);
    const visible=active&&!!geometry&&items.length>0;
    if(!visible)clearFrame();
    const changed=root.hidden===visible;
    root.hidden=!visible;
    if(changed)onchange();
    host.classList.toggle('has-inline-video',visible);
    host.classList.toggle('compact-inline-video',visible&&geometry.compact);
    host.classList.toggle('micro-inline-video',visible&&geometry.micro);
    if(!visible)return false;
    for(const [name,value]of Object.entries(geometry)){
      if(typeof value==='number')host.style.setProperty('--video-'+name.replace(/[A-Z]/g,m=>'-'+m.toLowerCase()),value+'px');
    }
    return true;
  };
  function select(id){
    if(!active||!geometry)return false;
    const next=items.find(item=>item.videoId===id);
    if(!next)return false;
    current=next;
    syncText();
    if(frame&&loadedId===id)return true;
    if(!frame){
      frame=doc.createElement('iframe');
      frame.className='inline-video-frame';
      frame.allow='encrypted-media; fullscreen; picture-in-picture';
      frame.allowFullscreen=true;
      frame.referrerPolicy='strict-origin-when-cross-origin';
      viewport.append(frame);
    }
    frame.title=current.name+' - YouTube';
    frame.src=embedUrl(id,doc.defaultView.location.origin);
    loadedId=id;
    open.hidden=true;
    onchange();
    return true;
  }
  open.addEventListener('click',()=>{if(current)select(current.videoId);});
  return{
    sync({enabled,entries,key}){
      active=enabled;
      const next=entries.filter(item=>validId(item.videoId));
      if(key!==session){session=key;clearFrame();current=null;}
      items=next;
      if(!current||!items.some(item=>item.videoId===current.videoId)){
        clearFrame();current=items[0]||null;
      }
      syncText();
      layout();
    },
    select,
    resize:layout,
    get visible(){return !root.hidden;},
    get selected(){return loadedId;},
    destroy(){clearFrame();root.remove();host.classList.remove('has-inline-video','compact-inline-video','micro-inline-video');}
  };
}
