const integer=(value,lo,hi)=>Number.isInteger(value)?Math.max(lo,Math.min(hi,value)):lo;
const range=Object.freeze([[5,7],[4,6],[4,6]]);
function mix(value){
  let x=value>>>0;
  x=Math.imul(x^(x>>>16),0x7feb352d);
  x=Math.imul(x^(x>>>15),0x846ca68b);
  return (x^(x>>>16))>>>0;
}
export const GOLDEN_BELL_BEER=Object.freeze(['Canned Beer','Bottled Beer','Kelly Draft']);
export function goldenBellInterval(owner,seed,night,first=false){
  const [low,high]=first?[2,4]:range[owner]||[4,6];
  return low+mix(seed^Math.imul(owner+1,0x85ebca6b)^Math.imul(night+1,0x9e3779b1))%(high-low+1);
}
export function sanitizeGoldenBell(raw,night){
  const max=integer(night+12,12,100000012);
  const last=integer(raw?.last,0,Math.max(0,night));
  const seed=integer(raw?.seed,0,0xffffffff);
  const due=integer(raw?.due,0,max);
  const seen=last?integer(raw?.seen,1,Math.max(last,1)):0;
  return {seed,due,last,seen};
}
export function startGoldenBellLedger(raw,owner,night,entropy){
  const state=sanitizeGoldenBell(raw,night);
  if(!state.seed)state.seed=(entropy>>>0)||1;
  if(!state.due||state.due<=state.last){
    state.due=state.last?state.last+goldenBellInterval(owner,state.seed,state.last):
      night-1+goldenBellInterval(owner,state.seed,night,true);
  }
  return state;
}
export function goldenBellCanRing(state,night){
  return !!state.seed&&night>=state.due&&night>state.last;
}
export function goldenBellCandidate(owner,signal,first){
  if(!signal)return false;
  if(owner===1)return signal.type==='train'&&
    signal.peak>=signal.before-(first?.012:.003)&&signal.peak>=signal.initial+(first?.001:.003);
  if(owner===0)return signal.type==='sing'&&signal.late&&signal.quiet>=(first?2.5:4)&&
    signal.peak>=signal.initial+(first?.001:.002);
  return owner===2&&signal.type==='service'&&signal.cleared&&signal.served>=(first?3:5);
}
export function recordGoldenBell(state,owner,night,ids,unit,wallet){
  if(!goldenBellCanRing(state,night)||!Array.isArray(ids)||!Number.isInteger(unit)||unit<=0)return null;
  const guests=[...new Set(ids.filter(id=>typeof id==='string'&&id))];
  const count=guests.length,income=unit*count;
  if(!count||!Number.isFinite(wallet)||wallet+income>1e9)return null;
  const first=!state.seen;
  state.last=night;state.due=night+goldenBellInterval(owner,state.seed,night);state.seen++;
  return {count,unit,income,ids:guests,first};
}
