const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(id);
export const watchUrl=id=>validId(id)?'https://www.youtube.com/watch?v='+id:null;

export function inlineVideoGeometry(width,height){
  if(width<460||height<286||width<height)return null;
  const inset=width<=1100||height<=500?6:8;
  const compact=height<=500,micro=height<378;
  const playerWidth=200;
  const playerHeight=200;
  const top=inset;
    const tileHeight=micro?34:compact?40:Math.min(112,Math.max(74,Math.round(height*.17)));
  const remaining=height-top-playerHeight-inset*2-tileHeight-4;
  if(remaining<(micro?34:48))return null;
  return{width:playerWidth,height:playerHeight,top,inset,tileHeight,compact,micro};
}

export function embedUrl(id,origin,start){
  if(!validId(id))return null;
  const url=new URL('https://www.youtube.com/embed/'+id);
  url.searchParams.set('autoplay','0');
  url.searchParams.set('playsinline','1');
  url.searchParams.set('controls','1');
  url.searchParams.set('enablejsapi','1');
  if(Number.isFinite(start)&&start>0)url.searchParams.set('start',String(Math.floor(start)));
  if(/^https?:\/\//.test(origin))url.searchParams.set('origin',origin);
  return url.href;
}

const iframeAPIs=new WeakMap();
function youtubeAPI(doc){
  const win=doc.defaultView;
  if(win.YT?.Player)return Promise.resolve(win.YT);
  if(iframeAPIs.has(doc))return iframeAPIs.get(doc);
  const pending=new Promise((resolve,reject)=>{
    let settled=false;
    const script=doc.createElement('script');
    const prior=win.onYouTubeIframeAPIReady;
    const finish=(ok)=>{
      if(settled)return;
      settled=true;
      win.clearTimeout(timer);
      if(win.onYouTubeIframeAPIReady===ready)win.onYouTubeIframeAPIReady=prior;
      if(ok&&win.YT?.Player)resolve(win.YT);
      else{script.remove();reject(new Error('YouTube iframe API unavailable'));}
    };
    const ready=()=>{try{if(typeof prior==='function')prior();}finally{finish(true);}};
    win.onYouTubeIframeAPIReady=ready;
    const timer=win.setTimeout(()=>finish(false),10000);
    script.src='https://www.youtube.com/iframe_api';
    script.async=true;
    script.onerror=()=>finish(false);
    doc.head.append(script);
  });
  iframeAPIs.set(doc,pending);
  pending.catch(()=>iframeAPIs.delete(doc));
  return pending;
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
  root.append(viewport);
  host.append(root);
  let frame=null,loadedId=null,items=[],active=false,geometry=null,session=null,current=null;
  let player=null,playerReady=false,generation=0,bookmark=null,deferredRestore=false,dartsSuspended=false,destroyed=false;
  let lastState=-1,lastTime=0,pendingRestore=null;
  const playState=state=>state===1||state===3;
  const readPlayer=()=>{
    let verified=false;
    if(playerReady&&player){
      try{
        const state=player.getPlayerState(),time=player.getCurrentTime();
        if(Number.isFinite(state)){lastState=state;verified=true;}
        if(Number.isFinite(time)&&time>=0)lastTime=time;
      }catch{}
    }
    return{state:lastState,time:lastTime,verified};
  };
  const clearFrame=()=>{
    generation++;
    const oldPlayer=player;
    player=null;playerReady=false;
    if(oldPlayer)try{oldPlayer.destroy();}catch{}
    if(frame){frame.remove();frame=null;}
    loadedId=null;lastState=-1;lastTime=0;pendingRestore=null;
    open.hidden=false;
  };
  const canResume=()=>active&&!dartsSuspended&&!root.hidden&&!!geometry&&doc.visibilityState!=='hidden';
  function attemptRestore(target){
    const restore=pendingRestore;
    if(!restore||!canResume()||!playerReady||!target)return;
    pendingRestore=null;
    if(restore.wasPlaying)try{target.playVideo();}catch{}
  }
  function attachAPI(targetFrame){
    const token=generation;
    void youtubeAPI(doc).then(YT=>{
      if(destroyed||generation!==token||frame!==targetFrame)return;
      player=new YT.Player(targetFrame,{
        events:{
          onReady:event=>{
            if(generation!==token||destroyed)return;
            player=event.target;playerReady=true;readPlayer();
            if(dartsSuspended){
              // An unverified hidden player is never allowed to start.
              if(playState(lastState))clearFrame();
              return;
            }
            if(pendingRestore){
              const restore=pendingRestore;
              if(restore.time>0&&typeof player.cueVideoById==='function'){
                try{player.cueVideoById({videoId:restore.id,startSeconds:restore.time});}
                catch{attemptRestore(player);}
              }else attemptRestore(player);
            }
          },
          onStateChange:event=>{
            if(generation!==token||destroyed)return;
            lastState=event.data;
            readPlayer();
            if(dartsSuspended&&playState(event.data)){
              clearFrame();return;
            }
            if(pendingRestore&&event.data===5)attemptRestore(event.target);
          },
          onAutoplayBlocked:()=>{
            if(generation===token)pendingRestore=null;
          },
          onError:()=>{
            if(generation===token){pendingRestore=null;playerReady=false;}
          }
        }
      });
    }).catch(()=>{});
  }
  const syncText=()=>{
    root.setAttribute('aria-label',t('In-game YouTube video','\uc778\uac8c\uc784 YouTube \uc601\uc0c1'));
    heading.textContent=t('Load video','\uc601\uc0c1 \ubd88\ub7ec\uc624\uae30');
    help.textContent=t('Then press Play in YouTube','YouTube \uc7ac\uc0dd \ubc84\ud2bc\uc744 \ub20c\ub7ec\uc8fc\uc138\uc694');
  };
  const layout=()=>{
    geometry=inlineVideoGeometry(host.clientWidth,host.clientHeight);
    const visible=active&&!dartsSuspended&&!!geometry&&items.length>0;
    if(!visible&&!dartsSuspended){
      if(!deferredRestore||!active)clearFrame();
    }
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
    if(deferredRestore&&bookmark&&!dartsSuspended&&bookmark.session===session){
      const restore=bookmark;bookmark=null;deferredRestore=false;
      if(items.some(item=>item.videoId===restore.id))select(restore.id,{...restore,wasPlaying:false});
    }
    return true;
  };
  function select(id,restore=null){
    if(!active||!geometry||dartsSuspended)return false;
    const next=items.find(item=>item.videoId===id);
    if(!next)return false;
    current=next;
    syncText();
    if(frame&&loadedId===id)return true;
    clearFrame();
    frame=doc.createElement('iframe');
    frame.className='inline-video-frame';
    frame.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';
    frame.allowFullscreen=true;
    frame.referrerPolicy='strict-origin-when-cross-origin';
    frame.title=current.name+' - YouTube';
    frame.src=embedUrl(id,doc.defaultView.location.origin,restore?.time);
    loadedId=id;
    pendingRestore=restore;
    open.hidden=true;
    viewport.append(frame);
    attachAPI(frame);
    onchange();
    return true;
  }
  async function suspendForDarts(){
    if(dartsSuspended)return;
    if(!frame||!loadedId){dartsSuspended=true;layout();return;}
    const selectedFrame=frame;
    const initial=readPlayer();
    bookmark={session,id:loadedId,time:initial.time,wasPlaying:playState(initial.state)};
    let safe=initial.verified&&[-1,0,2,5].includes(initial.state);
    if(playerReady&&player&&playState(initial.state)){
      try{player.pauseVideo();}catch{}
      // Confirm the native player paused while it is still visible.
      const until=Date.now()+450;
      while(!destroyed&&frame===selectedFrame&&Date.now()<until){
        const state=readPlayer();
        if(state.verified&&[-1,0,2,5].includes(state.state)){if(bookmark)bookmark.time=state.time;safe=true;break;}
        await new Promise(resolve=>doc.defaultView.setTimeout(resolve,25));
      }
    }
    if(destroyed)return;
    if(!safe||frame!==selectedFrame){clearFrame();}
    dartsSuspended=true;
    layout();
  }
  function resumeFromDarts(enabled=true){
    if(!dartsSuspended)return;
    const prior=bookmark;
    bookmark=null;
    dartsSuspended=false;
    active=enabled;
    if(!layout()){if(enabled&&prior?.session===session){bookmark=prior;deferredRestore=true;}return;}
    if(!prior||prior.session!==session)return;
    if(frame&&loadedId===prior.id&&playerReady){
      if(prior.wasPlaying&&canResume())try{player.playVideo();}catch{}
    }else if(items.some(item=>item.videoId===prior.id)){
      // A player that could not be safely paused was destroyed, not hidden.
      // Its time is restored only for the same show and same video.
      select(prior.id,prior);
    }
  }
  open.addEventListener('click',()=>{if(current)select(current.videoId);});
  return{
    sync({enabled,entries,key}){
      active=enabled;
      const next=entries.filter(item=>validId(item.videoId));
      if(key!==session){session=key;bookmark=null;deferredRestore=false;dartsSuspended=false;clearFrame();current=null;}
      items=next;
      if(!current||!items.some(item=>item.videoId===current.videoId)){
        clearFrame();current=items[0]||null;
      }
      syncText();
      layout();
    },
    select,
    suspendForDarts,
    resumeFromDarts,
    resize:layout,
    get visible(){return !root.hidden;},
    get selected(){return loadedId;},
    destroy(){destroyed=true;bookmark=null;deferredRestore=false;dartsSuspended=false;clearFrame();root.remove();host.classList.remove('has-inline-video','compact-inline-video','micro-inline-video');}
  };
}
