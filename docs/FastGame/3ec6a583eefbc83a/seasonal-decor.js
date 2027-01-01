// Decorative only. Does not join collision, seating, or save data.
const seasonActive = false;
const christmas = Object.freeze({
  original: {id:'pet-sounds', wall:[42,40], tree:[72,265,378]},
  ff: {id:'ff', wall:[289,41], tree:[61,258,368]},
  freebird: {id:'freebird', wall:[46,34], tree:[60,243,363]}
});

// Bulb positions in the original 960 by 558 venue artwork.
const lights=Object.freeze({
  original: {
    wall:[[51,260,"#f4db9e"],[65,251,"#e4b6f5"],[80,241,"#f4db9e"],[95,230,"#e4b6f5"],[109,218,"#f4db9e"],[124,205,"#e4b6f5"],[138,191,"#f4db9e"],[153,175,"#e4b6f5"],[168,159,"#f4db9e"],[182,141,"#e4b6f5"],[191,131,"#f4db9e"],[197,128,"#f4db9e"],[212,121,"#e4b6f5"],[227,113,"#f4db9e"],[242,101,"#e4b6f5"],[257,87,"#f4db9e"],[272,70,"#e4b6f5"],[287,52,"#f4db9e"],[290,48,"#e4b6f5"]],
    tree:[[97.6,350.6,"#e4b6f5"],[106.2,354.3,"#ec91aa"],[114.8,356.5,"#e4b6f5"],[123.4,356.5,"#e4b6f5"],[132.1,354.2,"#ec91aa"],[140.7,350.6,"#e4b6f5"],[102.8,329.4,"#e4b6f5"],[109.4,333.1,"#ec91aa"],[116,335.3,"#e4b6f5"],[122.7,335.3,"#e4b6f5"],[129.3,333,"#ec91aa"],[135.9,329.4,"#e4b6f5"],[107.9,308.2,"#e4b6f5"],[112.6,311.9,"#ec91aa"],[117.2,314.1,"#e4b6f5"],[121.9,314.1,"#e4b6f5"],[126.5,311.8,"#ec91aa"],[131.1,308.2,"#e4b6f5"],[113.1,287,"#e4b6f5"],[115.8,290.7,"#ec91aa"],[118.4,292.9,"#e4b6f5"],[121.1,292.9,"#e4b6f5"],[123.7,290.6,"#ec91aa"],[126.4,287,"#e4b6f5"],[120,271.1,"#f4db9e"]]
  },
  ff: {
    wall:[[308,53,"#ffbd79"],[326,68,"#ff705a"],[345,70,"#ffbd79"],[364,63,"#ff705a"],[372,68,"#ffbd79"],[391,80,"#ff705a"],[409,90,"#ffbd79"],[428,98,"#ff705a"],[447,103,"#ffbd79"],[466,106,"#ff705a"],[485,107,"#ffbd79"],[504,106,"#ff705a"],[508,106,"#ffbd79"]],
    tree:[[86.2,341.4,"#ff705a"],[94.6,344.9,"#e3e0d2"],[103,347.1,"#ff705a"],[111.3,347.1,"#ff705a"],[119.7,344.9,"#e3e0d2"],[128.1,341.3,"#ff705a"],[91.3,320.8,"#ff705a"],[97.7,324.3,"#e3e0d2"],[104.1,326.5,"#ff705a"],[110.6,326.5,"#ff705a"],[117,324.3,"#e3e0d2"],[123.5,320.7,"#ff705a"],[96.3,300.2,"#ff705a"],[100.8,303.7,"#e3e0d2"],[105.3,305.9,"#ff705a"],[109.8,305.9,"#ff705a"],[114.3,303.7,"#e3e0d2"],[118.8,300.1,"#ff705a"],[101.3,279.6,"#ff705a"],[103.9,283.1,"#e3e0d2"],[106.5,285.3,"#ff705a"],[109,285.3,"#ff705a"],[111.6,283.1,"#e3e0d2"],[114.2,279.5,"#ff705a"],[108,264.1,"#ffbd79"]]
  },
  freebird: {
    wall:[[55,281,"#ffe2a2"],[69,271,"#e9ad65"],[83,261,"#ffe2a2"],[96,248,"#e9ad65"],[110,233,"#ffe2a2"],[124,216,"#e9ad65"],[137,197,"#ffe2a2"],[148,181,"#ffe2a2"],[153,178,"#ffe2a2"],[167,170,"#e9ad65"],[180,160,"#ffe2a2"],[194,146,"#e9ad65"],[207,130,"#ffe2a2"],[220,110,"#e9ad65"],[231,94,"#e9ad65"],[237,93,"#ffe2a2"],[251,87,"#e9ad65"],[266,73,"#ffe2a2"],[280,52,"#e9ad65"],[286,42,"#e9ad65"]],
    tree:[[87.3,334.1,"#e9ad65"],[96.4,337.9,"#c95e58"],[105.5,340.3,"#e9ad65"],[114.6,340.3,"#e9ad65"],[123.7,337.9,"#c95e58"],[132.8,334,"#e9ad65"],[92.8,311.7,"#e9ad65"],[99.8,315.5,"#c95e58"],[106.8,317.9,"#e9ad65"],[113.8,317.9,"#e9ad65"],[120.8,315.5,"#c95e58"],[127.8,311.6,"#e9ad65"],[98.3,289.3,"#e9ad65"],[103.2,293.1,"#c95e58"],[108.1,295.5,"#e9ad65"],[113,295.5,"#e9ad65"],[117.9,293.1,"#c95e58"],[122.8,289.2,"#e9ad65"],[103.7,266.9,"#e9ad65"],[106.5,270.7,"#c95e58"],[109.3,273.1,"#e9ad65"],[112.1,273.1,"#e9ad65"],[114.9,270.7,"#c95e58"],[117.7,266.8,"#e9ad65"],[111,250.1,"#ffe2a2"]]
  }
});
const haloSize=20;
const curve=n=>n*n*(3-2*n);

function makeHalo(doc,color) {
  const halo=doc.createElement('canvas');
  halo.width=halo.height=haloSize;
  const ctx=halo.getContext('2d');
  const c=haloSize/2;
  const g=ctx.createRadialGradient(c,c,0,c,c,c);
  g.addColorStop(0,'#fff1d5e6');
  g.addColorStop(.23,color+'8c');
  g.addColorStop(.51,color+'3a');
  g.addColorStop(1,color+'00');
  ctx.fillStyle=g;
  ctx.fillRect(0,0,haloSize,haloSize);
  return halo;
}

export function createSeasonalDecor(doc) {
  const motion=doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)');
  const halos=new Map();
  const bulbs=(venue,kind)=>lights[venue][kind].map(([x,y,color],i)=>{
    if(!halos.has(color))halos.set(color,makeHalo(doc,color));
    return {x:Math.round(x),y:Math.round(y),halo:halos.get(color),
      period:2700+(i*311+(kind==='wall'?920:0))%1600,offset:(i*1319+113)%4200};
  });
  const pending=new Map();
  function get(venue) {
    if(!seasonActive)return null;
    const spec=christmas[venue];
    if(!spec)return null;
    if(!pending.has(venue)){
      const layers={wall:null,tree:null};
      pending.set(venue,layers);
      for(const kind of ['wall','tree']){
        const image=doc.createElement('img');
        image.decoding='async';
        image.addEventListener('load',()=>{
          if(image.naturalWidth) layers[kind]={image,x:spec[kind][0],y:spec[kind][1],depth:spec[kind][2],motion,bulbs:bulbs(venue,kind)};
        },{once:true});
        image.src=new URL('./art/seasonal/'+spec.id+'-'+kind+'.png',import.meta.url).href;
      }
    }
    return pending.get(venue);
  }
  return {get};
}

export function drawSeasonalLayer(ctx,layer,now) {
  if(!layer)return;
  ctx.drawImage(layer.image,layer.x,layer.y);
  if(!Number.isFinite(now)||layer.motion?.matches)return;
  ctx.save();
  const alpha=ctx.globalAlpha;
  for(const {x,y,halo,period,offset} of layer.bulbs){
    const t=((now+offset)%period)/period;
    if(t<.16||t>.76)continue;
    const peak=curve(t<.43?(t-.16)/.27:(.76-t)/.33);
    ctx.globalAlpha=alpha*peak*.68;
    ctx.drawImage(halo,x-haloSize/2,y-haloSize/2);
    if(peak>.72){
      ctx.globalAlpha=alpha*(peak-.72)*1.6;
      ctx.fillStyle='#fff0d4';
      ctx.fillRect(x-2,y,5,1);
      ctx.fillRect(x,y-2,1,5);
    }
  }
  ctx.restore();
}
