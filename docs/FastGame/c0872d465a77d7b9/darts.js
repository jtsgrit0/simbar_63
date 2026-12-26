const SECTORS = [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
const RADII = {outer:120,doubleIn:109,tripleOut:73,tripleIn:62,bull:18,innerBull:8};
const CENTER = 150;
const clamp = (value,low,high) => Math.min(high,Math.max(low,value));
const p = (r,a) => [CENTER+r*Math.cos(a),CENTER+r*Math.sin(a)];
const angle = (i) => (i*18-90)*Math.PI/180;
const CODE = {s:'S',d:'D',t:'T'};
const TEXT = {
  ko:{title:'\ud3ab\uc0ac\uc6b4\uc988 \ub2e4\ud2b8 501',close:'\uacf5\uc5f0 \ubcf5\uadc0',rules:'\ub354\ube14 \uc544\uc6c3 \u00b7 \ubc14\uae65 \ubd88 25 / \uc548\ucabd \ubd88 50',you:'\ub098',opponent:'\ub2e8\uace8 \uc190\ub2d8',aim:'01  \uc870\uc900',aimHint:'\ud328\ub4dc\ub97c \uc6c0\uc9c1\uc5ec \uc0c1\ud558\uc88c\uc6b0 \uc870\uc900',throw:'02  \ub358\uc9c0\uae30',throwHint:'\ub204\ub978 \ucc44 \uc810\uc744 \ubcf4\uace0, \uc6d0\ud558\ub294 \uacf3\uc5d0\uc11c \ub193\uae30',desktop:'\uc2a4\ud398\uc774\uc2a4\ub97c \ub20c\ub800\ub2e4 \ub193\uae30',remaining:'\ub0a8\uc740 \ub2e4\ud2b8',yourTurn:'\ub0b4 \ucc28\ub840',theirTurn:'\ub2e8\uace8 \uc190\ub2d8 \ucc28\ub840',bust:'\ubc84\uc2a4\ud2b8! \ud134 \uc2dc\uc791 \uc810\uc218\ub85c \ub3cc\uc544\uac11\ub2c8\ub2e4.',miss:'\ube57\ub098\uac10',won:'\uc2b9\ub9ac!',lost:'\ub2e8\uace8 \uc190\ub2d8 \uc2b9\ub9ac',again:'\ub2e4\uc2dc \uc2dc\uc791',locked:'\uc6c0\uc9c1\uc774\ub294 \uc810\uc774 \ub9de\ud790 \uc704\uce58\uc608\uc694',abort:'\ub358\uc9c0\uae30 \ucde8\uc18c',help:'\ubc29\ud5a5\ud0a4 \uc870\uc900 \u00b7 \uc2a4\ud398\uc774\uc2a4 \ub358\uc9c0\uae30 \u00b7 Esc \ubcf5\uadc0'},
  en:{title:'Pet Sounds Darts 501',close:'Back to show',rules:'Double out \u00b7 outer bull 25 / inner bull 50',you:'You',opponent:'Regular',aim:'01  AIM',aimHint:'Move on the pad to aim in both axes',throw:'02  THROW',throwHint:'Hold, then release on target',desktop:'Hold Space, then release',remaining:'Darts left',yourTurn:'Your turn',theirTurn:'Regular\u2019s turn',bust:'Bust! Back to the start of the turn.',miss:'Miss',won:'You win!',lost:'Regular wins',again:'New game',locked:'The moving dot is your landing point',abort:'Throw cancelled',help:'Arrow keys aim \u00b7 Space throws \u00b7 Esc returns'}
};

const DEFAULT_AIM=[241,150];
const AIM_OVAL={rx:46,ry:21};
const DOT_MARGIN=5;

export function pointForAim(aim,ms) {
  const x=.96*Math.sin(2*Math.PI*ms/1050);
  const y=.93*Math.sqrt(1-x*x)*Math.sin(2*Math.PI*ms/670+.55);
  return [
    clamp(aim[0]+(AIM_OVAL.rx-DOT_MARGIN)*x,4,296),
    clamp(aim[1]+(AIM_OVAL.ry-DOT_MARGIN)*y,4,296)
  ];
}

export function scoreDart(x,y) {
  const dx=x-CENTER,dy=y-CENTER,r=Math.hypot(dx,dy);
  if (!Number.isFinite(r) || r>RADII.outer) return {points:0,code:'MISS',double:false};
  if (r<=RADII.innerBull) return {points:50,code:'BULL',double:true};
  if (r<=RADII.bull) return {points:25,code:'25',double:false};
  const rad=Math.atan2(dy,dx);
  const idx=Math.floor((((rad+Math.PI/2+Math.PI/20)%(2*Math.PI))+2*Math.PI)%(2*Math.PI)/(Math.PI/10));
  const n=SECTORS[idx];
  const ring=r>=RADII.doubleIn?'d':r>=RADII.tripleIn&&r<=RADII.tripleOut?'t':'s';
  return {points:n*(ring==='d'?2:ring==='t'?3:1),code:CODE[ring]+n,double:ring==='d'};
}

export function createMatch() {
  return {scores:[501,501],turn:0,start:501,darts:0,winner:null,last:null};
}

export function applyDart(match,shot) {
  if (match.winner!==null) return null;
  const current=match.turn,next=match.scores[current]-shot.points;
  const bust=next<0 || next===1 || (next===0&&!shot.double);
  const win=!bust&&next===0;
  match.darts++;
  match.scores[current]=bust?match.start:next;
  match.last={...shot,bust,win,actor:current,after:match.scores[current]};
  if (win) match.winner=current;
  else if (bust||match.darts===3) {
    match.turn=1-current;
    match.darts=0;
    match.start=match.scores[match.turn];
  }
  return match.last;
}

function ringSlice(start,end,r0,r1) {
  const [x1,y1]=p(r1,start),[x2,y2]=p(r1,end),[x3,y3]=p(r0,end),[x4,y4]=p(r0,start);
  return `M${x1} ${y1}A${r1} ${r1} 0 0 1 ${x2} ${y2}L${x3} ${y3}A${r0} ${r0} 0 0 0 ${x4} ${y4}Z`;
}

function dartShape(opponent=false) {
  const wing=opponent?'#d29a55':'#e65d50', shade=opponent?'#764924':'#842b30';
  return `<path d="M0 0 12 -2 14 -3 25 -3 28 -1.7 36 -1.4 41 -7 48 -6 45 0 48 6 41 7 36 1.4 28 1.7 25 3 14 3 12 2Z" fill="#19151a" stroke="#17141b" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M0 0 13 -1.5V1.4Z" fill="#e9ded1"/>
    <path d="M12 -1.4 14 -3 25 -3 28 -1.6V1.6L25 3H14L12 1.3Z" fill="#aeb1b6"/>
    <path d="M13.5 -1.7H26.3M15 -2.7V2.6M18 -2.7V2.6M21 -2.7V2.6M24 -2.7V2.6" fill="none" stroke="#ebe7e2" stroke-width=".9"/>
    <path d="M16 -1V2.7M19 -1V2.7M22 -1V2.7M25 -1V2.4" stroke="#555865" stroke-width=".85"/>
    <path d="M28 -.8 43 -1.2 43 1.4 28 1.2Z" fill="#27242b"/>
    <path d="M35 0 41 -6.5 47 -5.8 44.6 0Z" fill="${wing}"/>
    <path d="M35 0 44.6 0 47 5.8 41 6.5Z" fill="${shade}"/>
    <path d="m38 -.8 3.6 -4.1 3.6 -.4-1.7 3.9z" fill="#f8b791"/>`;
}

function makeBoard() {
  const arcs=SECTORS.map((n,i)=>{
    const a=angle(i),s=a-Math.PI/20,e=a+Math.PI/20,[x,y]=p(135,a);
    const dark=i%2===0, single=dark?'#222833':'#bfb396', multi=dark?'#975266':'#427968';
    const paths=[[18,62,single],[62,73,multi],[73,109,single],[109,120,multi]]
      .map(([r0,r1,fill])=>`<path d="${ringSlice(s,e,r0,r1)}" fill="${fill}" stroke="#191e25" stroke-width="1"/>`).join('');
    return paths+`<text x="${x}" y="${y}" dominant-baseline="central" text-anchor="middle" fill="#f3eee2" font-size="12">${n}</text>`;
  }).join('');
  return `<svg viewBox="0 0 300 300" class="sb501-board-svg" aria-hidden="true">
    <defs>
      <pattern id="sb501-holes" width="3" height="3" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".37" fill="#11161d" opacity=".66"/></pattern>
      <filter id="sb501-held-flight-color" color-interpolation-filters="sRGB">
        <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -9 9 0 0 -.13" result="greenKey"/>
        <feComposite in="greenKey" in2="SourceAlpha" operator="in" result="wings"/>
        <feColorMatrix in="SourceGraphic" type="matrix" values="0 .92 0 0 .08  0 .27 0 0 0  0 .23 0 0 0  0 0 0 1 0" result="tint"/>
        <feComposite in="tint" in2="wings" operator="in" result="redWings"/>
        <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="redWings"/></feMerge>
      </filter>
    </defs>
    <circle cx="150" cy="150" r="145" fill="#131820" stroke="#54616a" stroke-width="2"/>
    <circle cx="150" cy="150" r="143" fill="none" stroke="#252f39" stroke-width="2"/>
    ${arcs}<circle cx="150" cy="150" r="18" fill="#427968" stroke="#1a2226"/>
    <circle cx="150" cy="150" r="8" fill="#b16c79" stroke="#1a2226"/>
    <circle cx="150" cy="150" r="119" fill="url(#sb501-holes)"/>
    <g class="sb501-hits"></g>
    <g class="sb501-impact" style="display:none">
      <line stroke="#ffde8c" stroke-width="1.4" stroke-dasharray="3 4"/>
      <circle r="4" fill="#ffde8c" stroke="#151b25" stroke-width="1.1"/>
    </g>
    <g class="sb501-cross" transform="translate(150 150)">
      <ellipse rx="${AIM_OVAL.rx}" ry="${AIM_OVAL.ry}" fill="none" stroke="#171820" stroke-width="4"/>
      <ellipse rx="${AIM_OVAL.rx}" ry="${AIM_OVAL.ry}" fill="none" stroke="currentColor" stroke-width="1.7"/>
    </g>
    <g class="sb501-release-point" transform="translate(150 150)">
      <circle r="3.2" fill="currentColor" stroke="#171820" stroke-width="1.6"/>
    </g>
    <g class="sb501-flight" style="display:none">
      <g class="sb501-dart-player">${dartShape()}</g>
      <g class="sb501-dart-opponent" style="display:none">${dartShape(true)}</g>
    </g>
  </svg>`;
}

function npcTarget(remaining) {
  const dbl=remaining>=2&&remaining<=40&&remaining%2===0?remaining/2:null;
  let n=20, radius=78, scatter=31;
  if (remaining===50) {radius=0;scatter=14;}
  else if (dbl!==null) {n=dbl;radius=115;scatter=12;}
  else if (remaining<=61&&remaining%2===1) {n=1;radius=91;scatter=14;}
  else if (remaining>42&&remaining<=60) {n=remaining-40;radius=91;scatter=17;}
  else if (remaining>80&&Math.random()<.42) {radius=67;scatter=22;}
  const [x,y]=p(radius,angle(SECTORS.indexOf(n)));
  return [x+(Math.random()-.5)*2*scatter,y+(Math.random()-.5)*2*scatter];
}

export function createDarts({host,onClose,language,handSrc,releaseHandSrc}={}) {
  if (!host||!host.ownerDocument) throw new TypeError('Darts requires a mounted host');
  const doc=host.ownerDocument,win=doc.defaultView;
  const layer=doc.createElement('div');
  layer.className='sb501';
  layer.hidden=true;
  layer.innerHTML=`<section class="sb501-dialog" role="dialog" aria-modal="true" aria-labelledby="sb501-title">
    <header class="sb501-head">
      <div><h2 id="sb501-title" data-l="title"></h2><span class="sb501-rules" data-l="rules"></span></div>
      <button class="sb501-close" type="button" data-l="close"></button>
    </header>
    <div class="sb501-score" aria-live="off">
      <div class="sb501-score-card"><span data-l="you"></span><strong class="sb501-you"></strong></div>
      <div class="sb501-score-card"><span data-l="opponent"></span><strong class="sb501-npc"></strong></div>
      <div class="sb501-turn"><span class="sb501-current"></span><span class="sb501-count"></span></div>
    </div>
    <div class="sb501-play">
      <div class="sb501-stage">
        <div class="sb501-board">${makeBoard()}<img class="sb501-hand" alt="" hidden></div>
      </div>
      <div class="sb501-controls">
        <div class="sb501-aim-card"><b data-l="aim"></b><span class="sb501-hint" data-l="aimHint"></span>
          <button class="sb501-aim" type="button"><span class="sb501-aim-dot"></span><span aria-hidden="true"></span></button>
        </div>
        <div class="sb501-throw-card"><b data-l="throw"></b><span class="sb501-hint" data-l="throwHint"></span>
          <button class="sb501-throw" type="button"><span class="sb501-arrow" aria-hidden="true"></span></button>
          <span class="sb501-desktop" data-l="desktop"></span>
        </div>
      </div>
    </div>
    <footer class="sb501-foot">
      <span class="sb501-status" role="status" aria-live="polite"></span><button class="sb501-again" type="button" data-l="again" hidden></button>
    </footer>
  </section>`;
  host.appendChild(layer);
  const q=s=>layer.querySelector(s);
  const aimPad=q('.sb501-aim'),throwPad=q('.sb501-throw'),closeBtn=q('.sb501-close'),again=q('.sb501-again');
  // Long press belongs to the dart controls, not the browser menu.
  const preventNativeGesture=event=>{if(event.cancelable)event.preventDefault();};
  for(const type of ['contextmenu','selectstart','dragstart'])
    layer.addEventListener(type,preventNativeGesture,{capture:true});
  for(const pad of [aimPad,throwPad]){
    pad.addEventListener('touchstart',preventNativeGesture,{passive:false});
    pad.addEventListener('touchmove',preventNativeGesture,{passive:false});
  }
  const cross=q('.sb501-cross'),flier=q('.sb501-flight'),hits=q('.sb501-hits'),img=q('.sb501-hand');
  const point=q('.sb501-release-point'),impact=q('.sb501-impact');
  const playerFlight=q('.sb501-dart-player'),opponentFlight=q('.sb501-dart-opponent');
  const releaseImg=releaseHandSrc?new win.Image():null;
  if (releaseImg) releaseImg.src=releaseHandSrc;
  if (handSrc) {
    img.addEventListener('load',()=>{img.hidden=false;});
    img.addEventListener('error',()=>{img.hidden=true;});
    img.src=handSrc;
  }
  let t=TEXT.ko,match=createMatch(),target=DEFAULT_AIM.slice(),points=[],status='',openState=false,locked=null,aimDrag=null;
  let paintedPoints,paintedLast;
  let lastSession,restoreFocus,timer=0,frame=0,anim=false,ctx=null,observer=null,hold=null,pointFrame=0;
  function chooseLanguage() {
    const value=typeof language==='function'?language():language;
    t=value==='en'?TEXT.en:TEXT.ko;
    layer.lang=value==='en'?'en':'ko';
    for (const n of layer.querySelectorAll('[data-l]')) n.textContent=t[n.dataset.l];
    aimPad.setAttribute('aria-label',t.aimHint);
    throwPad.setAttribute('aria-label',t.throwHint);
  }
  function paint() {
    q('.sb501-you').textContent=match.scores[0];
    q('.sb501-npc').textContent=match.scores[1];
    q('.sb501-current').textContent=match.winner===null?(match.turn?t.theirTurn:t.yourTurn):match.winner?t.lost:t.won;
    q('.sb501-count').textContent=match.winner===null?t.remaining+' '+(3-match.darts):'';
    cross.setAttribute('transform',`translate(${target[0]} ${target[1]})`);
    if (!hold&&!anim) setReleasePoint(target);
    point.classList.toggle('sb501-point-ready',!!hold||anim);
    aimPad.style.setProperty('--sb501-dot-x',100*target[0]/300+'%');
    aimPad.style.setProperty('--sb501-dot-y',100*target[1]/300+'%');
    layer.classList.toggle('sb501-locked',!!locked||anim);
    const inactive=anim||match.turn!==0||match.winner!==null;
    // Active pointer capture must remain alive until release.
    aimPad.disabled=inactive;
    throwPad.disabled=inactive&&!hold;
    again.hidden=match.winner===null;
    q('.sb501-status').textContent=locked?t.locked:status;
    const last=points[points.length-1];
    if(paintedPoints===points&&paintedLast===last)return;
    paintedPoints=points;paintedLast=last;
    hits.replaceChildren(...points.filter(entry=>entry.shot.code!=='MISS').map(entry=>{
      const c=doc.createElementNS('http://www.w3.org/2000/svg','g');
      c.innerHTML=dartShape(entry.actor!==0);
      c.setAttribute('transform',`translate(${entry.xy[0]} ${entry.xy[1]}) rotate(${entry.rotation}) scale(.58)`);
      return c;
    }));
  }
  function setAim(x,y) {
    if (!openState||locked||anim||match.turn!==0||match.winner!==null) return;
    impact.style.display='none';
    target=[clamp(x,4,296),clamp(y,4,296)];
    paint();
  }
  function movePointer(e) {
    const r=aimPad.getBoundingClientRect();
    if (r.width&&r.height) setAim(300*(e.clientX-r.left)/r.width,300*(e.clientY-r.top)/r.height);
  }
  function beep(hit) {
    const Audio=win.AudioContext||win.webkitAudioContext;
    if (!Audio||!ctx||ctx.state!=='running') return;
    try {
      const osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;
      osc.type='triangle';osc.frequency.setValueAtTime(hit?672:220,now);
      gain.gain.setValueAtTime(.038,now);gain.gain.exponentialRampToValueAtTime(.0001,now+.075);
      osc.connect(gain).connect(ctx.destination);osc.start(now);osc.stop(now+.08);
    } catch (_) {}
  }
  function readyAudio() {
    const Audio=win.AudioContext||win.webkitAudioContext;
    try {if (!ctx&&Audio) ctx=new Audio(); if (ctx&&ctx.state==='suspended') ctx.resume().catch(()=>{});} catch (_) {}
  }
  function scheduleNpc() {
    win.clearTimeout(timer);
    if (openState&&match.turn===1&&match.winner===null) timer=win.setTimeout(()=>{
      if (openState&&match.turn===1&&!anim) launch(npcTarget(match.scores[1]),1);
    },450);
  }
  function setReleasePoint(xy) {
    point.setAttribute('transform',`translate(${xy[0]} ${xy[1]})`);
  }
  function stopHold() {
    if(pointFrame)win.cancelAnimationFrame(pointFrame);
    pointFrame=0;hold=null;
  }
  function startHold(kind,id) {
    if(!openState||anim||match.turn!==0||match.winner!==null||hold||locked||aimDrag!==null)return false;
    readyAudio();
    locked=target.slice();
    hold={kind,id,xy:pointForAim(locked,win.performance.now())};
    impact.style.display='none';
    setReleasePoint(hold.xy);paint();
    const tick=now=>{
      if(!hold)return;
      hold.xy=pointForAim(locked,now);
      setReleasePoint(hold.xy);
      pointFrame=win.requestAnimationFrame(tick);
    };
    pointFrame=win.requestAnimationFrame(tick);
    return true;
  }
  function releaseAt() {
    const aim=locked,xy=hold.xy;
    stopHold();
    launch(xy,0,aim);
  }
  function showImpact(aim,xy) {
    if(!aim)return;
    const line=impact.querySelector('line'),dot=impact.querySelector('circle');
    line.setAttribute('x1',aim[0]);line.setAttribute('y1',aim[1]);
    line.setAttribute('x2',xy[0]);line.setAttribute('y2',xy[1]);
    dot.setAttribute('cx',xy[0]);dot.setAttribute('cy',xy[1]);
    impact.style.removeProperty('display');
  }
  function launch(xy,actor=0,aim=null) {
    if (!openState||anim||match.winner!==null||match.turn!==actor) return;
    locked=null;
    anim=true;
    const started=win.performance.now(),from=[255,253];
    const straight=Math.atan2(xy[1]-from[1],xy[0]-from[0])*180/Math.PI+180;
    const shot=scoreDart(...xy);
    const duration=win.matchMedia?.('(prefers-reduced-motion: reduce)').matches?30:235;
    playerFlight.style.display=actor===0?'':'none';
    opponentFlight.style.display=actor===0?'none':'';
    flier.style.removeProperty('display');
    img.classList.toggle('sb501-release',actor===0);
    if (actor===0&&releaseImg?.complete&&releaseImg.naturalWidth>0) img.src=releaseHandSrc;
    paint();
    const advance=(now)=>{
      if (!openState) return;
      const elapsed=clamp((now-started)/duration,0,1);
      const x=from[0]+(xy[0]-from[0])*elapsed;
      const y=from[1]+(xy[1]-from[1])*elapsed-22*4*elapsed*(1-elapsed);
      flier.setAttribute('transform',`translate(${x} ${y}) rotate(${straight}) scale(${1-.5*elapsed})`);
      if (elapsed<1) {frame=win.requestAnimationFrame(advance);return;}
      flier.style.display='none';
      img.classList.remove('sb501-release');
      if (handSrc&&img.getAttribute('src')!==handSrc) img.src=handSrc;
      anim=false;
      const prev=match.turn;
      const registered=applyDart(match,shot);
      points.push({xy,shot,actor,rotation:straight});
      if (points.length>6) points.shift();
      status=registered.bust?t.bust:(shot.code==='MISS'?t.miss:shot.code+'  -'+shot.points);
      showImpact(aim,xy);
      beep(shot.points>0);
      paint();
      if (match.winner!==null) again.focus({preventScroll:true});
      else if (match.turn!==prev&&match.turn===0) aimPad.focus({preventScroll:true});
      scheduleNpc();
    };
    frame=win.requestAnimationFrame(advance);
  }
  function endAim(e) {
    if (aimDrag!==e.pointerId) return;
    aimDrag=null;
  }
  aimPad.addEventListener('pointerdown',e=>{
    if (e.button!==0||aimDrag!==null||locked) return;
    aimDrag=e.pointerId;
    aimPad.setPointerCapture?.(e.pointerId);
    movePointer(e);
    e.preventDefault();
  });
  aimPad.addEventListener('pointermove',e=>{if(aimDrag===e.pointerId)movePointer(e);});
  for (const ev of ['pointerup','pointercancel','lostpointercapture']) aimPad.addEventListener(ev,endAim);
  function cancelGesture(message=false) {
    if(hold) {
      const active=hold;
      stopHold();locked=null;
      if(active.kind==='pointer'&&throwPad.hasPointerCapture?.(active.id))throwPad.releasePointerCapture(active.id);
      if(message)status=t.abort;
      paint();
    }
    if(aimDrag!==null) {
      const id=aimDrag;
      aimDrag=null;
      if(aimPad.hasPointerCapture?.(id))aimPad.releasePointerCapture(id);
    }
  }
  throwPad.addEventListener('pointerdown',e=>{
    if(e.button!==0||!startHold('pointer',e.pointerId))return;
    throwPad.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  });
  throwPad.addEventListener('pointerup',e=>{
    if(hold?.kind==='pointer'&&hold.id===e.pointerId)releaseAt();
  });
  for(const ev of ['pointercancel','lostpointercapture'])throwPad.addEventListener(ev,e=>{
    if(hold?.kind==='pointer'&&hold.id===e.pointerId)cancelGesture(true);
  });
  throwPad.addEventListener('click',e=>{
    if(e.detail!==0)return;
    if(hold?.kind==='activation')releaseAt();
    else startHold('activation',null);
  });
  function close() {
    if(!openState)return false;
    openState=false;
    win.clearTimeout(timer);win.cancelAnimationFrame(frame);
    timer=0;frame=0;anim=false;
    img.classList.remove('sb501-release');flier.style.display='none';
    if (handSrc&&img.getAttribute('src')!==handSrc)img.src=handSrc;
    cancelGesture();
    observer?.disconnect();
    win.removeEventListener('resize',cancelOnResize);
    win.removeEventListener('orientationchange',cancelOnResize);
    win.removeEventListener('blur',cancelOnResize);
    layer.hidden=true;
    if(restoreFocus?.isConnected)restoreFocus.focus({preventScroll:true});
    if(typeof onClose==='function')onClose();
    return true;
  }
  function reset() {
    match=createMatch();target=DEFAULT_AIM.slice();points=[];status='';
    impact.style.display='none';paint();
    aimPad.focus({preventScroll:true});
  }
  function cancelOnResize() {
    cancelGesture();
  }
  function open(options={}) {
    if(openState)return false;
    restoreFocus=doc.activeElement;
    chooseLanguage();
    if('sessionKey' in options&&options.sessionKey!==lastSession) {
      lastSession=options.sessionKey;match=createMatch();target=DEFAULT_AIM.slice();points=[];status='';
      impact.style.display='none';
    }
    openState=true;
    layer.hidden=false;
    win.addEventListener('resize',cancelOnResize);
    win.addEventListener('orientationchange',cancelOnResize);
    win.addEventListener('blur',cancelOnResize);
    try {
      const wrapper=win.frameElement?.parentElement;
      const el=wrapper?.closest('[data-rotated]')||wrapper;
      if(el&&win.MutationObserver){
        observer=new win.MutationObserver(cancelOnResize);
        observer.observe(el,{attributes:true,attributeFilter:['data-rotated']});
      }
    } catch (_) {}
    paint();
    closeBtn.focus({preventScroll:true});
    scheduleNpc();
    return true;
  }
  function handleKey(event) {
    if(!openState)return false;
    if(event.defaultPrevented)return true;
    const k=event.key;
    if(k==='Tab') {
      const controls=[closeBtn,aimPad,throwPad,again].filter(x=>!x.hidden&&!x.disabled);
      const i=controls.indexOf(doc.activeElement);
      const next=event.shiftKey?(i>0?i-1:controls.length-1):(i+1)%controls.length;
      controls[next]?.focus({preventScroll:true});
    } else if(k==='Escape') close();
    else if(k==='Enter'&&(doc.activeElement===closeBtn||doc.activeElement===again)) doc.activeElement.click();
    else if(k===' '&&doc.activeElement===again) doc.activeElement.click();
    else if(k===' '||k==='Enter') {
      if(!event.repeat)startHold('key',k);
    }
    else if(k.startsWith('Arrow')) {
      const dx=k==='ArrowLeft'?-1:k==='ArrowRight'?1:0,dy=k==='ArrowUp'?-1:k==='ArrowDown'?1:0;
      setAim(target[0]+dx*(event.shiftKey?1:5),target[1]+dy*(event.shiftKey?1:5));
    } else if(event.ctrlKey||event.metaKey||event.altKey)return true;
    event.preventDefault();
    return true;
  }
  closeBtn.addEventListener('click',close);
  again.addEventListener('click',reset);
  layer.addEventListener('keydown',handleKey);
  function finishKey(event) {
    if(hold?.kind!=='key'||!openState||hold.id!==event.key)return;
    event.preventDefault();
    releaseAt();
  }
  layer.addEventListener('keyup',finishKey);
  function destroy() {
    close();
    layer.remove();
    if(ctx&&ctx.state!=='closed')ctx.close().catch(()=>{});
  }
  return {open,close,handleKey,cancelGesture:cancelOnResize,destroy,isOpen:()=>openState};
}
