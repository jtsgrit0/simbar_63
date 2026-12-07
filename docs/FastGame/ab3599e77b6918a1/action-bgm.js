const IDS=new Set(['train','wall','slam','surf','horns','headbang','airguitar','jump','dance','skank','sing','flash','encore']);
const VARIANTS=new Set(['a','b','c']);
const MAX_SECONDS=30;

function setting(volume,fallback=.18){
  return Number.isFinite(volume)?Math.min(1,Math.max(0,volume)):fallback;
}

export function actionBgmUrl(id,variant='a'){
  if(!IDS.has(id))return null;
  const v=typeof variant==='string'?variant.toLowerCase():'a';
  return new URL('./action-bgm/'+id+'-'+(VARIANTS.has(v)?v:'a')+'.mp3',import.meta.url).href;
}

export function createActionBgm({onDuck=()=>{},AudioClass=globalThis.Audio}={}){
  let active=null,ducking=false;

  function duck(value){
    if(ducking===value)return;
    ducking=value;
    onDuck(value);
  }

  function stop(){
    const current=active;active=null;
    if(current){
      clearTimeout(current.timer);
      for(const [event,handler] of current.listeners)current.audio.removeEventListener(event,handler);
      current.audio.pause();
      current.audio.removeAttribute('src');
      current.audio.load();
    }
    duck(false);
  }

  function play(id,{variant,remaining,volume,elapsed}={}){
    stop();
    const url=actionBgmUrl(id,variant);
    const seconds=Math.min(MAX_SECONDS,Number.isFinite(remaining)?remaining:MAX_SECONDS);
    const level=setting(volume);
    if(!url||!AudioClass||seconds<=0||level===0)return false;
    let audio;
    try{audio=new AudioClass();}catch{return false;}
    const current={audio,listeners:[],timer:null};
    active=current;
    const valid=()=>active===current;
    const listen=(type,callback)=>{
      const handler=()=>{if(valid())callback();};
      audio.addEventListener(type,handler);
      current.listeners.push([type,handler]);
    };
    const end=()=>{if(valid())stop();};
    const offset=Number.isFinite(elapsed)?Math.min(MAX_SECONDS,Math.max(0,elapsed)):0;
    if(offset>0)listen('loadedmetadata',()=>{
      if(Number.isFinite(audio.duration)&&offset>=audio.duration){end();return;}
      try{audio.currentTime=offset;}catch{}
    });
    listen('playing',()=>{if(!audio.paused&&!audio.ended)duck(true);});
    for(const event of ['pause','waiting','stalled'])listen(event,()=>{
      if(event==='pause'||audio.readyState<3)duck(false);
    });
    for(const event of ['error','ended'])listen(event,end);
    try{
      audio.preload='auto';
      audio.loop=false;
      audio.volume=level;
      audio.src=url;
      if(offset>0){try{audio.currentTime=offset;}catch{}}
      current.timer=setTimeout(end,seconds*1000);
      const pending=audio.play();
      if(typeof pending?.then==='function')pending.then(undefined,end);
      return true;
    }catch{end();return false;}
  }

  function setVolume(value){
    if(!active)return;
    const level=setting(value,active.audio.volume);
    if(level===0){stop();return;}
    active.audio.volume=level;
  }

  return{play,stop,setVolume};
}
