export const VISIT_KEY='SimBar.GuestVisit.v1';
export const NIGHT_SECONDS=180;
export const REGULAR_IDS=Object.freeze(['sociable','focused','shy']);
export const DRINKS=Object.freeze({
  highball:{price:9000,ko:'\ud558\uc774\ubcfc',en:'Highball'},
  soda:{price:5000,ko:'\ub77c\uc784 \uc18c\ub2e4',en:'Lime soda'}
});
export const ROSTER=Object.freeze([
  ['jiwoo','\uc9c0\uc6b0','Jiwoo','\ud55c\uad6d','Korea',0],
  ['harin','\ud558\ub9b0','Harin','\uce90\ub098\ub2e4','Canada',1],
  ['minjae','\ubbfc\uc7ac','Minjae','\ud55c\uad6d','Korea',2],
  ['sora','\uc18c\ub77c','Sora','\uc77c\ubcf8','Japan',0],
  ['maya','\ub9c8\uc57c','Maya','\ud544\ub9ac\ud540','Philippines',0],
  ['leo','\ub808\uc624','Leo','\ube0c\ub77c\uc9c8','Brazil',1],
  ['amina','\uc544\ubbf8\ub098','Amina','\ud504\ub791\uc2a4','France',0],
  ['alex','\uc54c\ub809\uc2a4','Alex','\ud638\uc8fc','Australia',2],
  ['ian','\uc774\uc548','Ian','\uc544\uc77c\ub79c\ub4dc','Ireland',1],
  ['yuan','\uc720\uc548','Yuan','\ub300\ub9cc','Taiwan',1]
].map(Object.freeze));
export const GENDERS=Object.freeze([
  ['\uc5ec\uc131','Woman'],['\ub0a8\uc131','Man'],['\ub17c\ubc14\uc774\ub108\ub9ac','Nonbinary']
].map(Object.freeze));
export const ENTRY=Object.freeze({x:-8.9,z:-8.5});
const cap=(v,min,max,fallback=min)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
const integer=(v,min,max,fallback=min)=>Math.trunc(cap(v,min,max,fallback));
const validDrink=id=>typeof id==='string'&&Object.hasOwn(DRINKS,id);
export function sanitizeGuest(raw){
  const db={version:1,nights:integer(raw?.nights,0,100000),memories:{},visit:null};
  for(const av of ROSTER){
    const m=raw?.memories?.[av[0]];
    if(!m)continue;
    const clean={};
    for(const id of REGULAR_IDS){
      const r=m[id];if(!r)continue;
      clean[id]={visits:integer(r.visits,0,100000),darts:integer(r.darts,0,100000),last:integer(r.last,0,100000)};
    }
    db.memories[av[0]]=clean;
  }
  const v=raw?.visit;
  if(!v||!ROSTER.some(a=>a[0]===v.avatar))return db;
  db.visit={avatar:v.avatar,night:integer(v.night,1,100000,1),age:cap(v.age,0,NIGHT_SECONDS),
    cash:integer(v.cash,0,40000,40000),heat:cap(v.heat,0,100),x:cap(v.x,-9.4,9.1,ENTRY.x),z:cap(v.z,-9.46,3.45,ENTRY.z),
    lastDrink:validDrink(v.lastDrink)?v.lastDrink:null,
    order:validDrink(v.order?.id)?{id:v.order.id,due:cap(v.order.due,0,NIGHT_SECONDS+15)}:null};
  db.nights=Math.max(db.nights,db.visit.night);
  return db;
}
export function beginGuest(db,avatar){
  if(db.visit||!ROSTER.some(a=>a[0]===avatar))return false;
  db.nights=Math.min(100000,db.nights+1);
  db.visit={avatar,night:db.nights,age:0,cash:40000,heat:0,...ENTRY,lastDrink:null,order:null};
  return true;
}
export function moment(visit){
  const song=Math.floor(visit.age/35),beat=visit.age%35;
  const kind=(song+visit.night-1)%3;
  return {song,between:beat>=25,busy:beat>=7&&beat<=24&&kind!==0,kind,last:NIGHT_SECONDS-visit.age<=25};
}
export function queueDrink(visit,id){
  if(!validDrink(id)||visit.order||visit.cash<DRINKS[id].price||visit.age>=NIGHT_SECONDS-12)return false;
  visit.cash-=DRINKS[id].price;
  visit.order={id,due:visit.age+(moment(visit).busy?10:3)};
  return true;
}
export function serveDrink(visit){
  if(!visit.order||visit.age<visit.order.due)return null;
  const id=visit.order.id;visit.lastDrink=id;visit.order=null;
  return id;
}
export function meetGuest(db,id,played=false){
  const v=db.visit;if(!v||!REGULAR_IDS.includes(id))return;
  const person=db.memories[v.avatar]??=(Object.create(null));
  const m=person[id]??={visits:0,darts:0,last:0};
  if(m.last!==v.night){m.last=v.night;m.visits++;}
  if(played)m.darts++;
}
export function responseFor(db,id){
  const v=db.visit,here=moment(v);
  const m=(db.memories[v.avatar]||{})[id];
  if(id==='bar')return v.order?'waiting':v.lastDrink?'repeat':here.busy?'busy':'welcome';
  if(id==='focused')return here.between?(m?.visits?'recognized':'songBreak'):'listening';
  if(id==='sociable')return m?.darts?'rematch':here.kind===2?'warmup':'invite';
  if(id==='shy')return m?.darts?'rematch':m?.last<v.night?'recognized':here.between?'shyInvite':'quiet';
  return 'unknown';
}
export const SOLO=Object.freeze(['horns','headbang','airguitar','jump','dance','skank','slam','flash']);
export const GROUP=Object.freeze({sing:[12,12,2],train:[20,35,2],wall:[30,55,3],surf:[38,75,3],encore:[36,155,2]});
export function readiness(v,id,available){
  if(SOLO.includes(id))return true;
  const [energy,age,count]=GROUP[id]||[Infinity,Infinity,Infinity];
  return v.heat>=energy&&v.age>=age&&available>=count&&v.age<NIGHT_SECONDS-10;
}
