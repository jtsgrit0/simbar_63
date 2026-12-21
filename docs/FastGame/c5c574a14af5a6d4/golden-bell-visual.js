const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x));
const s=x=>{x=clamp(x);return x*x*(3-2*x);};
const mix=(a,b,p)=>a+(b-a)*p;
const tau=Math.PI*2;
const colors=['#ffd66e','#ff9f73','#ef567c','#73dbdc','#f4f0b0','#c5adff'];
const rand=n=>{const x=Math.sin(n*123.421+91.1)*43758.5453;return x-Math.floor(x);};
const won=x=>'\u20a9'+x.toLocaleString('ko-KR');
const ink='#1d101b';

export const GOLDEN_BELL_CASH_START=5.35;
export const GOLDEN_BELL_CASH_END=16.64;
export const GOLDEN_BELL_VISUAL_DURATION=19;
export function goldenBellPaidCount(count,age){
  return clamp(Math.floor((age-GOLDEN_BELL_CASH_START)/(GOLDEN_BELL_CASH_END-GOLDEN_BELL_CASH_START)*count+1e-7),0,count);
}

export function createGoldenBellVisual({host,canvas,world,g}){
  const layer=document.createElement('canvas');
  layer.className='golden-bell-visual';
  layer.setAttribute('aria-hidden','true');
  layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:38;display:none';
  host.append(layer);
  const c=layer.getContext('2d');
  const media=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
  const tr=(en,ko)=>g.language==='en'?en:ko;
  let W=1280,H=720,scale=1,lastEvent=null,lastAge=-1,lastW=0,lastH=0;
  let confetti=[],originCache=[],walletCache=null,walletAge=-999;
  function hide(){
    if(lastEvent)layer.style.display='none';
    lastEvent=null;lastAge=-1;originCache=[];walletCache=null;walletAge=-999;
  }
  function poly(p,fill,stroke=null,lw=2){
    c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=fill;c.fill();
    if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.lineJoin='bevel';c.stroke();}
  }
  function star(x,y,r,col,a=1){
    c.save();c.globalAlpha*=a;
    poly([[x,y-r],[x+r*.22,y-r*.2],[x+r,y],[x+r*.22,y+r*.19],[x,y+r],[x-r*.22,y+r*.19],[x-r,y],[x-r*.22,y-r*.2]],col);
    c.restore();
  }
  function label(text,x,y,size=18,color='#ffdda0',align='center',weight=800){
    c.font=weight+' '+size+'px SimBarUI, Noto Sans CJK KR, sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(text,x,y);
  }
  function panel(x,y,w,h,edge='#70543a',fill='#181321e8',rad=9){
    c.beginPath();c.roundRect(x,y,w,h,rad);c.fillStyle=fill;c.fill();c.lineWidth=1.5;c.strokeStyle=edge;c.stroke();
  }
  function bell(x,y,z,angle,brightness){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(z,z);
    const gild=c.createLinearGradient(-61,-30,63,56);
    gild.addColorStop(0,'#ffed9d');gild.addColorStop(.32,'#ffe275');gild.addColorStop(.62,'#edac45');gild.addColorStop(1,'#a55b29');
    c.lineJoin='bevel';
    poly([[-12,-50],[-10,-62],[-3,-66],[6,-66],[13,-60],[14,-51]],'#ffda73',ink,5);
    poly([[-70,36],[-58,23],[-52,8],[-49,-14],[-44,-29],[-33,-43],[-18,-50],[18,-50],[33,-43],[44,-29],[49,-14],[52,8],[58,23],[70,36],[70,46],[-70,46]],gild,ink,7);
    poly([[-52,26],[-45,12],[-43,-11],[-39,-27],[-30,-36],[-19,-41],[-7,-43],[-16,-32],[-25,-30],[-32,-19],[-34,2],[-39,18]],'#fff1ad');
    poly([[13,-44],[31,-36],[39,-23],[45,7],[51,21],[59,31],[43,27],[36,11],[31,-12],[24,-26]],'#d18a36');
    poly([[-73,37],[73,37],[71,51],[63,57],[-63,57],[-71,51]],'#ffd368',ink,5);
    poly([[-56,47],[56,47],[48,57],[-48,57]],'#7c4226');
    c.fillStyle='#7a4426';c.fillRect(-4,53,8,14);
    poly([[-13,64],[-8,59],[8,59],[13,64],[11,72],[7,76],[-7,76],[-11,72]],'#f5bc50',ink,4);
    c.fillStyle='#fff1aa';c.fillRect(-5,63,7,4);
    if(brightness>0)star(-27,-32,14,'#fffcda',brightness);
    c.restore();
  }
  const sources=[[.04,.14,1.22],[.96,.15,1.28],[.04,.87,1.42],[.95,.84,1.48],[.18,.35,1.75],[.84,.38,1.84],[.51,.1,2.15],[.52,.91,2.41],[.11,.59,2.88],[.88,.57,3.1],[.28,.31,3.31],[.76,.28,3.52],[.27,.67,4.12],[.78,.64,4.32]];
  const makeConfetti=()=>sources.flatMap(([x,y,start],j)=>Array.from({length:27},(_,i)=>{
    const id=j*99+i;
    const direction=i*tau/27+.27*rand(id);
    return {x:x*W,y:y*H,start:start+rand(id+1)*.14,dx:Math.cos(direction),dy:Math.sin(direction),speed:100+rand(id+2)*235,life:.95+rand(id+3)*.9,k:i%colors.length,id};
  }));
  function fireworks(t){
    confetti.forEach(q=>{
      const dt=t-q.start;
      if(dt<0||dt>=q.life)return;
      const p=dt/q.life, alpha=(1-p)**.75;
      const x=q.x+q.dx*q.speed*dt*(1-.29*p), y=q.y+q.dy*q.speed*dt+115*dt*dt;
      c.save();c.globalAlpha=alpha;
      if(dt<.38){
        c.strokeStyle=colors[q.k];c.lineWidth=2; c.beginPath();c.moveTo(x-22*q.dx,y-22*q.dy);c.lineTo(x,y);c.stroke();
      }
      if(q.id%5===0)star(x,y,6*(1-.55*p),colors[q.k]);
      else{c.translate(x,y);c.rotate(q.id+7*dt);c.fillStyle=colors[q.k];c.fillRect(-3,-1,7,3);}
      c.restore();
    });
  }
  function banknote(x,y,rotation,scale,index){
    c.save();c.translate(x,y);c.rotate(rotation);c.scale(scale,scale);
    const tint=['#a6d68b','#78bd9a','#eed875'][index%3],edge='#233934';
    poly([[-14,-7],[13,-7],[15,-5],[15,6],[-13,6],[-15,4],[-15,-5]],tint,edge,1.8);
    c.fillStyle=edge;c.fillRect(-10,-3,4,1);c.fillRect(7,1,4,1);
    c.strokeStyle=edge;c.lineWidth=1.2;c.beginPath();c.ellipse(0,0,4,3,0,0,tau);c.stroke();
    c.fillStyle='#dfebad';c.fillRect(-12,-5,23,1);
    c.restore();
  }

  function captureOrigins(event,width,height){
    const guests=new Map(g.actors.map(a=>[a.id,a]));
    const hostRect=host.getBoundingClientRect(),canvasRect=canvas.getBoundingClientRect();
    const left=canvasRect.left-hostRect.left,top=canvasRect.top-hostRect.top;
    const sx=canvasRect.width/Math.max(1,canvas.clientWidth),sy=canvasRect.height/Math.max(1,canvas.clientHeight);
    originCache=Array.from({length:Math.min(120,event.count)},(_,i)=>{
      const actor=guests.get(event.ids?.[i]);
      const p=actor&&Number.isFinite(actor.x)&&Number.isFinite(actor.z)?world.worldToScreen(actor.x,actor.z,.32):null;
      if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y)){
        return {x:clamp((left+p.x*sx)/scale,22,W-22),y:clamp((top+p.y*sy)/scale,100,H-30)};
      }
      return {x:mix(W*.16,W*.76,rand(i+142)),y:mix(H*.34,H*.80,rand(i+357))};
    });
  }
  function currentWallet(t){
    if(t-walletAge>=.18||!walletCache){
      const vault=host.querySelector('.pet-cash-vault')||host.querySelector('.hud-wallet');
      const r=vault?.getBoundingClientRect(),b=host.getBoundingClientRect();
      walletCache=r?.width&&r?.height?
        {x:clamp((r.left-b.left+r.width*.68)/scale,40,W-30),
         y:clamp((r.top-b.top+r.height*.76)/scale,22,H-20)}:
        {x:W*.59,y:32};
      walletAge=t;
    }
    return walletCache;
  }
  function draw(event,age){
    if(!c||!event||age<0||age>=GOLDEN_BELL_VISUAL_DURATION||!event.count){hide();return;}
    const width=host.clientWidth,height=host.clientHeight;
    if(!width||!height){hide();return;}
    if(event===lastEvent&&lastAge===age&&lastW===width&&lastH===height)return;
    const reduced=!!media?.matches;
    const t=reduced?2.5:age;
    const updated=event!==lastEvent||width!==lastW||height!==lastH;
    lastEvent=event;lastAge=age;lastW=width;lastH=height;
    if(updated){
      const dpr=Math.min(1.5,window.devicePixelRatio||1,Math.sqrt(3400000/(width*height)));
      scale=Math.max(.25,Math.min(width/1280,height/720));
      W=width/scale;H=height/scale;
      layer.width=Math.max(1,Math.round(width*dpr));
      layer.height=Math.max(1,Math.round(height*dpr));
      c.setTransform(layer.width/W,0,0,layer.height/H,0,0);
      confetti=makeConfetti();captureOrigins(event,width,height);walletAge=-999;
      layer.style.display='block';
    }
    c.clearRect(0,0,W,H);
    const origin={x:W*.5,y:H*.45};
    const celebration=(reduced?(age<2.25?1:0):s((t-1.07)/.24)*(1-s((t-4.49)/.6)));
    if(celebration>0){
      c.fillStyle='rgba(24,11,22,'+(.47*celebration)+')';c.fillRect(0,0,W,H);
      const glow=c.createRadialGradient(origin.x,origin.y,20,origin.x,origin.y,H*.58);
      glow.addColorStop(0,'rgba(255,172,60,'+(.36*celebration)+')');glow.addColorStop(1,'rgba(255,172,60,0)');
      c.fillStyle=glow;c.fillRect(0,0,W,H);
      for(let i=0;i<14;i++){
        const a=i*tau/14+t*.07,rr=H*.85;c.globalAlpha=celebration*.10;
        poly([[origin.x,origin.y],[origin.x+Math.cos(a)*rr,origin.y+Math.sin(a)*rr],
          [origin.x+Math.cos(a+.12)*rr,origin.y+Math.sin(a+.12)*rr]],i%3?'#ffce64':'#ffaf78');
      }
      c.globalAlpha=1;
      for(const [ix,shift,dy,sf] of [[0,-109,4,1.23],[2,109,4,1.23],[1,0,-14,1.70]]){
        const enter=t-1.14-ix*.05, alpha=s(enter/.26)*(1-s((t-3.92-ix*.10)/.72));
        if(alpha<=0)continue;
        const over=1-Math.exp(-Math.max(0,enter)*7)*Math.cos(enter*10);
        const z=sf*(.23+.77*over)*Math.min(W/1280,H/720);
        const skew=(shift===0?0:shift<0?-.17:.17)+Math.sin(enter*14+ix*.91)*.31*Math.exp(-Math.max(0,enter)*.48);
        c.save();c.globalAlpha=alpha;
        bell(origin.x+shift*Math.min(W/1280,H/720),origin.y+dy-46*(1-s(enter/.35)),z,skew,.55+.4*Math.sin(enter*12));
        c.restore();
      }
      const txt=s((t-1.55)/.27)*(1-s((t-3.48)/.45));
      if(txt>0){
        c.save();c.globalAlpha=txt;const x=origin.x,y=H*.65;
        c.font='900 66px SimBarUI, sans-serif';c.textAlign='center';c.textBaseline='middle';
        c.lineJoin='bevel';c.lineWidth=13;c.strokeStyle='#211522';c.strokeText('GOLDEN BELL!',x,y);
        c.lineWidth=4;c.strokeStyle='#bc7238';c.strokeText('GOLDEN BELL!',x,y);
        c.fillStyle='#fff0a3';c.fillText('GOLDEN BELL!',x,y);
        label('\uace8\ub4e0\ubca8',x,y+44,24,'#fff9e5');
        c.restore();
      }
    }
    if(!reduced)fireworks(t);

    const count=event.count,unit=event.unit*1000;
    const score=goldenBellPaidCount(count,age);
    const chant=reduced?(age>=2.25&&age<5.35?1:0):s((t-3.72)/.34)*(1-s((t-6.1)/.5));
    if(chant>0){
      c.save();c.globalAlpha=chant;
      panel(W/2-205,H-113,410,65,'#e2a95c','#1e1724f5');
      label(tr('EVERYONE CHEERS!','\uc804 \uad00\uac1d \uac74\ubc30!'),W/2,H-89,26,'#ffe298');
      label(tr(count+' guests / one beer each','\uad00\uac1d '+count+'\uba85 / \ub9e5\uc8fc \ud55c \uc794\uc529'),W/2,H-63,15,'#f9e9c8');
      c.restore();
    }
    if(age>GOLDEN_BELL_CASH_START-.55){
      const till=currentWallet(age);
      if(!reduced)for(let i=0;i<originCache.length;i++){
        const launch=GOLDEN_BELL_CASH_START+(i/count)*(GOLDEN_BELL_CASH_END-GOLDEN_BELL_CASH_START)-.53;
        const elapsed=age-launch,dur=.62+rand(i+600)*.28,p=clamp(elapsed/dur);
        if(p<=0||p>=1)continue;
        const q=s(p),from=originCache[i];
        const x=mix(from.x,till.x-22+13*(i%4),q)+Math.sin(p*Math.PI)*(rand(i+39)-.5)*120;
        const y=mix(from.y,till.y,q)-Math.sin(p*Math.PI)*(38+rand(i+199)*86);
        if(i%3===0)star(x-11,y+7,7*(1-p),'#fff4bb',.85);
        banknote(x,y,(i%3-1)*.42+Math.sin(p*10+i)*.19,.72+.20*(1-p),i);
      }
      if(score){
        const n=Math.min(20,Math.ceil(20*score/count));
        for(let i=0;i<n;i++){
          const b=Math.floor(i/4),col=i%4;
          banknote(till.x-22+13*col,till.y+3-b*2,0,.34,i);
        }
      }
    }
    const receipt=reduced?(age>=6.35?1:0):s((t-6.35)/.55)*(1-s((t-18.65)/.35));
    if(receipt>0){
      const orderOpen=!!host.querySelector('.pet-three-preview');
      const pw=470,x=(W-pw)/2,y=H-110-(orderOpen?Math.min(105,H*.14):0);
      c.save();c.globalAlpha=receipt;
      panel(x,y,pw,76,score===count?'#f9ce71':'#8e6949','#181722f2');
      label(tr(count+' beers x ', '\ub9e5\uc8fc '+count+'\uc794 x ')+won(unit),x+20,y+24,16,'#fff0c4','left');
      const income=score===count?event.income*1000:Math.min(event.income,score*event.unit)*1000;
      label('+'+won(income),x+pw-17,y+25,26,'#ffdb76','right');
      c.fillStyle='#423047';c.fillRect(x+20,y+51,pw-40,7);
      c.fillStyle=score===count?'#fff1aa':'#efb557';c.fillRect(x+20,y+51,(pw-40)*score/count,7);
      const complete=event.first?
        tr('SETTLED / FIRST BELL STICKER', '\uacb0\uc81c \uc644\ub8cc / \uccab \uace8\ub4e0\ubca8 \uc2a4\ud2f0\ucee4'):
        tr('SETTLED','\uacb0\uc81c \uc644\ub8cc');
      label(score===count?complete:tr('SETTLING','\uacb0\uc81c \uc9c4\ud589')+'  '+score+' / '+count,x+20,y+66,11,'#e9d9b6','left');
      c.restore();
    }
  }
  return {draw,destroy(){hide();layer.remove();}};
}
