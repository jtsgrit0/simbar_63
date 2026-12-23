const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
const texts = {
  open:'\ub3cc\ubc1c\ubbf8\uc158: \ud640 \uad00\ucc30',
  close:'\uad00\ucc30 \ub2eb\uae30',
  protect:'\uc190\ub2d8 \ubcf4\ud638 \uc694\uccad',
  notice:'\uac00\uc0c1 \uc548\uc804 \ubbf8\uc158',
  search:'\uad00\uac1d\uc744 \ud0ed\ud558\uac70\ub098 \ub04c\uc5b4 \ud655\ub300\ud558\uc138\uc694. \uac70\uc808\ud55c \uc190\ub2d8\uc5d0\uac8c \ub2e4\uc2dc \uc811\uadfc\ud558\ub294 \ud589\ub3d9\uc744 \ucc3e\uc73c\uc138\uc694.',
  first:'\ub2e8\uc11c 1/2: \uac70\uc808 \ud655\uc778. \uac19\uc740 \uc0ac\ub78c\uc774 \ub2e4\uc2dc \uc811\uadfc\ud558\ub294\uc9c0 \uc9c0\ucf1c\ubcf4\uc138\uc694.',
  second:'\ub2e8\uc11c 2/2: \uac70\uc808 \ub4a4 \ubc18\ubcf5 \uc811\uadfc\ub97c \ud655\uc778\ud588\uc5b4\uc694.'
};

export function createFFObservation({host,canvas,g,project,onOpen,dispatch}){
  const controller=new AbortController();
  const listen=(node,type,fn,options={})=>node.addEventListener(type,fn,{...options,signal:controller.signal});
  const layer=document.createElement('canvas');
  layer.className='ff-optical-lens';layer.hidden=true;layer.setAttribute('aria-hidden','true');
  const ctx=layer.getContext('2d');
  const desk=document.createElement('aside');
  desk.className='ff-safety-desk';desk.hidden=true;
  desk.innerHTML='<button class="ff-lens-toggle" type="button" aria-expanded="false"></button><div class="ff-lens-read" hidden><small></small><p role="status"></p><button class="ff-lens-staff" type="button" disabled></button></div>';
  const toggle=desk.querySelector('.ff-lens-toggle'),read=desk.querySelector('.ff-lens-read');
  const title=read.querySelector('small'),status=read.querySelector('p'),staff=read.querySelector('.ff-lens-staff');
  host.append(layer,desk);
  let open=false,point=null,drag=null,blocked=true,event=null,seenFor=0,lastAt=null,openAt=0,autoFollow=false;
  const labels=(en,ko)=>g.language==='en'?en:texts[ko];
  const set=(el,txt)=>{if(el.textContent!==txt)el.textContent=txt;};
  const canOpen=()=>!!ctx&&!blocked&&g.owner===1&&g.playing&&!g.paused&&
    ['look','approach','bother','backoff','observe'].includes(g.floor.ffIncident?.phase);
  function setOpen(value){
    if(open===value)return;
    open=value;point=null;drag=null;seenFor=0;lastAt=null;autoFollow=false;openAt=performance.now();
    layer.hidden=true;read.hidden=!value;
    toggle.setAttribute('aria-expanded',String(value));
    if(value)onOpen();
  }
  function sync(hide=blocked){
    blocked=hide;
    if(event!==g.floor.ffIncident){event=g.floor.ffIncident;setOpen(false);}
    const available=canOpen();
    desk.hidden=!available;
    if(!available){setOpen(false);return;}
    set(toggle,open?labels('Close lens','close'):labels('Incident: observe floor','open'));
    set(staff,labels('Call staff to protect guest','protect'));
    set(title,labels('Fictional safety incident','notice'));
    const proof=event.evidence||0;
    staff.disabled=proof!==3||!['bother','observe'].includes(event.phase);
    set(status,proof===3?labels('2/2: Repeated approach after refusal confirmed.','second'):
      proof&1?labels('1/2: Refusal seen. Watch for the same person to approach again.','first'):
      labels('Tap or drag to zoom. Watch for someone approaching again after a refusal.','search'));
  }
  function aim(p){point=p;seenFor=0;lastAt=null;autoFollow=false;layer.hidden=false;}
  const coords=e=>{
    const b=canvas.getBoundingClientRect();
    return {x:(e.clientX-b.left)*canvas.clientWidth/b.width,y:(e.clientY-b.top)*canvas.clientHeight/b.height};
  };
  listen(toggle,'click',()=>{if(canOpen()){setOpen(!open);sync();}});
  listen(staff,'click',()=>{if(open&&canOpen()&&!staff.disabled&&dispatch()){setOpen(false);sync();}});
  listen(canvas,'pointerdown',e=>{
    if(!open||e.button!==0)return;
    drag=e.pointerId;canvas.setPointerCapture?.(drag);aim(coords(e));
    e.preventDefault();e.stopImmediatePropagation();
  },{capture:true});
  listen(canvas,'pointermove',e=>{
    if(!open||drag!==e.pointerId)return;
    const p=coords(e);if(Math.hypot(p.x-point.x,p.y-point.y)>5)aim(p);
    e.preventDefault();e.stopImmediatePropagation();
  },{capture:true});
  for(const kind of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,kind,()=>{drag=null;});
  listen(canvas,'click',e=>{if(open){e.preventDefault();e.stopImmediatePropagation();}},{capture:true});
  listen(window,'keydown',e=>{
    if(!open)return;
    if(e.key==='Escape'){setOpen(false);sync();toggle.focus({preventScroll:true});e.preventDefault();e.stopImmediatePropagation();return;}
    const movement={ArrowLeft:[-14,0],ArrowRight:[14,0],ArrowUp:[0,-14],ArrowDown:[0,14]}[e.key];
    if(!movement)return;
    const old=point||{x:canvas.clientWidth/2,y:canvas.clientHeight/2};
    aim({x:clamp(old.x+movement[0],0,canvas.clientWidth),y:clamp(old.y+movement[1],0,canvas.clientHeight)});
    e.preventDefault();e.stopImmediatePropagation();
  },{capture:true});
  function capture(now){
    if(!open||!point||!canOpen()||now-(lastAt??-1000)<32)return;
    const dt=lastAt===null?0:Math.min(.08,(now-lastAt)/1000);lastAt=now;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio||1,1.35),pw=Math.round(w*ratio),ph=Math.round(h*ratio);
    if(layer.width!==pw||layer.height!==ph){layer.width=pw;layer.height=ph;}
    const r=clamp(Math.min(w,h)*.22,54,134);
    const progress=matchMedia('(prefers-reduced-motion: reduce)').matches?1:clamp((now-openAt)/175,0,1);
    const zoom=1+1.35*(1-(1-progress)**3);
    const a=g.actors.find(a=>a.id===event.id&&a.visible!==false);
    const b=g.actors.find(a=>a.id===event.targets[0]&&a.visible!==false);
    const ap=a&&project(a),bp=b&&project(b);
    const midpoint=ap&&bp?{x:(ap.x+bp.x)/2,y:(ap.y+bp.y)/2}:null;
    const spot=autoFollow&&midpoint?midpoint:point;
    const cx=clamp(spot.x,r+4,w-r-4),cy=clamp(spot.y,r+4,h-r-4);
    const sr=r/zoom;
    const within=midpoint&&Math.hypot(midpoint.x-spot.x,midpoint.y-spot.y)<sr+8&&
      Math.max(Math.hypot(ap.x-spot.x,ap.y-spot.y),Math.hypot(bp.x-spot.x,bp.y-spot.y))<sr+12;
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
    ctx.fillStyle='#10102070';ctx.beginPath();ctx.rect(0,0,w,h);ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill('evenodd');
    ctx.save();ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.clip();
    ctx.fillStyle='#131724';ctx.fillRect(cx-r,cy-r,r*2,r*2);ctx.imageSmoothingEnabled=false;
    const x0=clamp(spot.x-sr,0,w),x1=clamp(spot.x+sr,0,w),y0=clamp(spot.y-sr,0,h),y1=clamp(spot.y+sr,0,h);
    if(x1>x0&&y1>y0)ctx.drawImage(canvas,x0*canvas.width/w,y0*canvas.height/h,(x1-x0)*canvas.width/w,(y1-y0)*canvas.height/h,
      cx+(x0-spot.x)*zoom,cy+(y0-spot.y)*zoom,(x1-x0)*zoom,(y1-y0)*zoom);
    const behavior=within&&event.phase==='bother'&&b.ffDiscomfort&&event.elapsed>.22;
    if(behavior){
      const handX=cx+(bp.x-spot.x)*zoom,handY=cy+(bp.y-spot.y)*zoom,dir=Math.sign(ap.x-bp.x)||1;
      ctx.strokeStyle='#fff1ca';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(handX,handY+4);
      ctx.lineTo(handX+dir*11,handY-8);ctx.stroke();
      ctx.fillStyle='#ffe8bb';ctx.fillRect(handX+dir*11-3,handY-11,6,7);
      seenFor+=dt;
      if(seenFor>=.32){
        const previous=event.evidence||0;
        if(event.index===0)event.evidence=previous|1;
        else if(previous&1)event.evidence=previous|2;
        if(event.evidence&1)autoFollow=true;
        if(previous!==event.evidence)sync();
      }
    }else seenFor=0;
    ctx.restore();
    for(const [width,color] of [[6,'#151c25'],[2,event.evidence===3?'#a5f9ce':event.evidence?'#fbd88c':'#e6daae']]){
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke();
    }
  }
  return {sync,capture,get open(){return open;},close(){setOpen(false);},destroy(){controller.abort();layer.remove();desk.remove();}};
}
