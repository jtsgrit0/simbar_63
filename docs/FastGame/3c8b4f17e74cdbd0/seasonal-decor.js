// Decorative only. Does not join collision, seating, or save data.
const christmas = Object.freeze({
  original: {id:'pet-sounds', wall:[42,40], tree:[72,265,378]},
  ff: {id:'ff', wall:[289,41], tree:[61,258,368]},
  freebird: {id:'freebird', wall:[46,34], tree:[60,243,363]}
});

export function createSeasonalDecor(doc) {
  const pending=new Map();
  function get(venue) {
    const spec=christmas[venue];
    if(!spec)return null;
    if(!pending.has(venue)){
      const layers={wall:null,tree:null};
      pending.set(venue,layers);
      for(const kind of ['wall','tree']){
        const image=doc.createElement('img');
        image.decoding='async';
        image.addEventListener('load',()=>{
          if(image.naturalWidth) layers[kind]={image,x:spec[kind][0],y:spec[kind][1],depth:spec[kind][2]};
        },{once:true});
        image.src=new URL('./art/seasonal/'+spec.id+'-'+kind+'.png',import.meta.url).href;
      }
    }
    return pending.get(venue);
  }
  return {get};
}

export function drawSeasonalLayer(ctx,layer) {
  if(layer)ctx.drawImage(layer.image,layer.x,layer.y);
}
