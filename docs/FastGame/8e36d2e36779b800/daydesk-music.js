import {dayDeskUrl} from './pages-shared-art.js';
const tracks=Object.freeze([
  'daydesk-audio/jessy-alt-rock.m4a',
  'daydesk-audio/edison-metal.m4a',
  'daydesk-audio/jaiden-jazz.m4a'
]);
const mobileTracks=Object.freeze([
  'daydesk-audio/mobile-jessy-alt-rock.m4a',
  'daydesk-audio/mobile-edison-metal.m4a',
  'daydesk-audio/mobile-jaiden-jazz.m4a'
]);

function mobileMedia(){
  const n=globalThis.navigator;
  return !!(n&&(n.userAgentData?.mobile||n.userAgentData?.platform==='Android'||
    /Android|iPhone|iPod|iPad/i.test(n.userAgent||'')||
    (n.platform==='MacIntel'&&n.maxTouchPoints>1)));
}

export class DayDeskMusic {
  constructor({useMedia=mobileMedia()}={}){
    this.usesMedia=useMedia;
    this.media=null;this.mediaUrl='';this.mediaUnlocked=false;
    this.mediaPending=0;this.mediaSerial=0;this.mediaAttempted=false;this.mediaSuspended=false;
    this.context=null;this.owner=-1;this.voice=null;this.gain=null;
    this.buffers=new Map();this.pending=null;this.failed=false;
  }
  sync(owner,trigger=false){
    if(!Number.isInteger(owner)||!tracks[owner]){this.stop();return;}
    if(owner!==this.owner){this.stop();this.owner=owner;}
    if(this.usesMedia){this.mediaSuspended=false;this.syncMedia(trigger);return;}
    if(trigger){
      this.failed=false;
      try{
        const AudioContext=globalThis.AudioContext||globalThis.webkitAudioContext;
        if(!AudioContext)return;
        this.context??=new AudioContext();
        if(this.context.state!=='running')void this.context.resume().catch(()=>{});
      }catch{return;}
    }
    const context=this.context;
    if(!context||context.state!=='running'||this.voice||this.pending||this.failed)return;
    const cached=this.buffers.get(owner);
    if(cached){this.play(cached);return;}
    const request=new AbortController();this.pending=request;
    void this.load(owner,context,request);
  }
  syncMedia(trigger){
    // Mobile media elements can start directly inside the trusted click.
    // Do not wait for Web Audio resumption or decoding before requesting play.
    if(trigger){this.mediaUnlocked=true;this.failed=false;}
    if(!this.mediaUnlocked||this.mediaPending||(!trigger&&(this.mediaAttempted||this.failed)))return;
    try{
      if(!this.media){
        const audio=new globalThis.Audio();
        audio.preload='auto';audio.loop=true;audio.playsInline=true;
        audio.muted=false;
        try{audio.volume=.65;}catch{}
        this.media=audio;
      }
      const audio=this.media,url=dayDeskUrl(mobileTracks[this.owner],import.meta.url).href;
      if(url!==this.mediaUrl){
        this.mediaUrl=url;audio.src=url;
      }else if(trigger&&audio.error){audio.load();}
      if(!audio.paused&&!audio.ended)return;
      this.mediaAttempted=true;
      const token=++this.mediaSerial;
      this.mediaPending=token;
      const done=error=>{
        if(this.mediaPending!==token)return;
        this.mediaPending=0;
        if(error)this.failed=true;
      };
      const result=audio.play();
      if(result&&typeof result.then==='function')result.then(()=>done(false),()=>done(true));
      else done(false);
    }catch{this.mediaPending=0;this.mediaAttempted=true;this.failed=true;}
  }
  suspend(){
    if(!this.usesMedia){this.stop();return;}
    if(this.owner<0||this.mediaSuspended)return;
    this.mediaSuspended=true;
    this.mediaPending=0;this.mediaSerial++;this.mediaAttempted=false;this.failed=false;
    try{this.media?.pause();}catch{}
  }
  stopMedia(){
    this.mediaSuspended=false;
    this.mediaPending=0;this.mediaSerial++;
    this.mediaAttempted=false;
    if(!this.media)return;
    try{this.media.pause();}catch{}
    try{this.media.currentTime=0;}catch{}
  }
  async load(owner,context,request){
    try{
      const response=await fetch(dayDeskUrl(tracks[owner],import.meta.url),{signal:request.signal});
      if(!response.ok)throw new Error('Day desk audio is unavailable');
      const buffer=await context.decodeAudioData(await response.arrayBuffer());
      if(this.pending!==request||this.owner!==owner||request.signal.aborted)return;
      this.buffers.set(owner,buffer);
      this.pending=null;
      if(context.state==='running')this.play(buffer);
    }catch{
      if(this.pending===request){this.pending=null;this.failed=true;}
    }
  }
  play(buffer){
    try{
      const context=this.context;
      const gain=context.createGain(),voice=context.createBufferSource();
      voice.buffer=buffer;voice.loop=true;
      voice.connect(gain);gain.connect(context.destination);
      const time=context.currentTime;
      gain.gain.setValueAtTime(0,time);gain.gain.linearRampToValueAtTime(.24,time+.3);
      this.voice=voice;this.gain=gain;voice.start(time);
    }catch{this.stopVoice();this.failed=true;}
  }
  stopVoice(){
    if(!this.voice)return;
    try{this.voice.stop();}catch{}
    this.voice.disconnect();this.gain.disconnect();this.voice=null;this.gain=null;
  }
  stop(){
    if(this.owner<0)return;
    this.owner=-1;
    this.pending?.abort();this.pending=null;
    this.failed=false;this.stopVoice();this.stopMedia();
  }
  destroy(){
    this.stop();this.buffers.clear();
    if(this.media){try{this.media.pause();this.media.removeAttribute('src');this.media.load();}catch{}}
    this.media=null;this.mediaUrl='';this.mediaUnlocked=false;
    if(this.context&&this.context.state!=='closed')void this.context.close().catch(()=>{});
    this.context=null;
  }
}
