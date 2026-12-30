const actions=Object.freeze({
  horns:['\ub77d\uc190','ROCK','#f48353','#ffdb85'],
  headbang:['\ud5e4\ub4dc\ubc45','HEADBANG','#df6079','#fcc3ce'],
  airguitar:['\uc5d0\uc5b4\uae30\ud0c0','GUITAR','#e66af3','#ffd184'],
  jump:['\uc810\ud504','JUMP','#a4ee7d','#ffffbd'],
  dance:['\ub304\uc2a4','DANCE','#c18fff','#ffb7e7'],
  skank:['\uc2a4\ucea5\ud0b9','SKANK','#f4a34e','#b7f2aa'],
  slam:['\uc2ac\ub7a8','SLAM','#ff566b','#ffca5e'],
  train:['\uae30\ucc28\ub180\uc774','TRAIN','#51e2e8','#fadb72'],
  wall:['\uc6d4\uc624\ub370','WALL','#ff603e','#fed986'],
  surf:['\uc11c\ud551','SURF','#59a9ff','#8dffe4'],
  sing:['\ub5bc\ucc3d','SING','#73caff','#eea7ed'],
  flash:['\ud50c\ub798\uc2dc','FLASH','#ebe4a7','#f3a9ff'],
  encore:['\uc575\ucf5c','ENCORE','#f4ad55','#fff4af']
});
const duration=880;
const svgNs='http://www.w3.org/2000/svg';
const css=`
.simbar-action-impact{position:absolute;inset:0;z-index:8;pointer-events:none;overflow:hidden;user-select:none}
.simbar-action-impact[hidden]{display:none}
.simbar-action-impact .simbar-impact-stamp{position:absolute;top:45%;left:50%;max-width:67%;height:auto;display:grid;place-items:center;transform:translate(-50%,-50%) rotate(-7deg);isolation:isolate;pointer-events:none}
.simbar-action-impact .simbar-impact-stamp.is-live{animation:simbar-impact-hit 880ms cubic-bezier(.19,.78,.29,1) both}
.simbar-action-impact .simbar-impact-shape{position:absolute;inset:-18% -14%;width:128%;height:136%;overflow:visible;z-index:-1;filter:drop-shadow(2px 5px 0 #100c16bd);pointer-events:none}
.simbar-action-impact .simbar-impact-outline{fill:#200f20ed;stroke:var(--impact-accent);stroke-width:3;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.simbar-action-impact .simbar-impact-rays{fill:none;stroke:var(--impact-accent);stroke-width:2;stroke-linecap:round;opacity:.77;vector-effect:non-scaling-stroke}
.simbar-action-impact .simbar-impact-copy{position:relative;white-space:nowrap;font:italic 900 clamp(22px,min(5.1vw,8vh),63px)/1.12 'Arial Black','Noto Sans KR','Malgun Gothic',sans-serif;letter-spacing:-.025em;color:var(--impact-paper);paint-order:stroke fill;-webkit-text-stroke:.13em #160c1a;text-shadow:0 .1em var(--impact-accent),0 .17em #120c16;padding:.17em .61em .2em;pointer-events:none}
.simbar-action-impact .simbar-impact-copy[lang="ko"]{font-style:normal;letter-spacing:-.05em}
@keyframes simbar-impact-hit{
  0%{opacity:.96;transform:translate(-50%,-50%) rotate(-9deg) scale(.83)}
  13%{opacity:1;transform:translate(-50%,-50%) rotate(-7deg) scale(1.04)}
  29%,70%{opacity:1;transform:translate(-50%,-50%) rotate(-7deg) scale(1)}
  100%{opacity:0;transform:translate(-50%,-56%) rotate(-7deg) scale(.97)}
}
@media(prefers-reduced-motion:reduce){
 .simbar-action-impact .simbar-impact-stamp.is-live{animation:none;transform:translate(-50%,-50%) rotate(-7deg)}
}
`;

function makeSvg(doc,tag,attrs){
  const n=doc.createElementNS(svgNs,tag);
  for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);
  return n;
}

export function createActionImpact(host){
  const doc=host.ownerDocument,win=doc.defaultView;
  const layer=doc.createElement('div'),style=doc.createElement('style');
  layer.className='simbar-action-impact';
  layer.hidden=true;
  layer.setAttribute('aria-hidden','true');
  style.textContent=css;
  const stamp=doc.createElement('div');
  stamp.className='simbar-impact-stamp';
  const shape=makeSvg(doc,'svg',{viewBox:'0 0 300 126',preserveAspectRatio:'none',focusable:'false',class:'simbar-impact-shape'});
  shape.append(
    makeSvg(doc,'path',{class:'simbar-impact-rays',d:'M24 29L7 20 M15 65L0 66 M25 98L10 107 M91 16L84 4 M216 15L226 3 M277 31L293 24 M284 64L300 65 M274 97L290 106 M100 106L95 120 M211 106L218 122'}),
    makeSvg(doc,'polygon',{class:'simbar-impact-outline',points:'29,54 12,38 53,37 47,19 83,28 94,13 122,26 148,10 170,25 199,12 210,26 247,17 246,34 286,34 270,52 289,61 270,73 287,91 245,89 249,108 214,98 203,113 175,100 152,115 127,101 99,115 86,100 50,108 53,91 16,94 29,76 12,65'})
  );
  const copy=doc.createElement('span');
  copy.className='simbar-impact-copy';
  stamp.append(shape,copy);
  layer.append(style,stamp);
  host.append(layer);
  let timer=null,disposed=false;

  function clear(){
    if(timer!==null){win.clearTimeout(timer);timer=null;}
    layer.hidden=true;
    delete layer.dataset.impactAction;
    stamp.classList.remove('is-live');
    copy.textContent='';
  }

  function show(id,language){
    if(disposed||!Object.hasOwn(actions,id))return false;
    clear();
    const [ko,en,accent,paper]=actions[id];
    const english=language==='en';
    copy.lang=english?'en':'ko';
    copy.textContent=(english?en:ko)+'!';
    layer.style.setProperty('--impact-accent',accent);
    layer.style.setProperty('--impact-paper',paper);
    layer.dataset.impactAction=id;
    layer.hidden=false;
    // Restart the one-shot animation even if the caller replaces an active label.
    void stamp.offsetWidth;
    stamp.classList.add('is-live');
    timer=win.setTimeout(clear,duration);
    return true;
  }

  function destroy(){clear();disposed=true;layer.remove();}
  return {show,clear,destroy};
}
