export const LEGACY_SAVE_KEY='SimBar.Operations.v1';
export const PROGRESS_KEY='SimBar.Web.Progress.v2';
const LOCK_NAME=PROGRESS_KEY+'.write';
const valid=raw=>{
  if(typeof raw!=='string')return false;
  try{const p=JSON.parse(raw);return p?.version===1&&typeof p.journeyJson==='string'&&Number.isFinite(p.money)&&!!JSON.parse(p.journeyJson||'{}');}catch{return false;}
};

export async function openProgressStore(options={}){
  let storage,locks;
  try{storage=options.storage===undefined?globalThis.localStorage:options.storage;}catch{}
  try{locks=options.locks===undefined?globalThis.navigator?.locks:options.locks;}catch{}
  let baseline=null,legacyAtOpen=null,raw=null,unsafe=false;
  const read=()=>{if(!storage)throw new Error('Storage unavailable');return storage.getItem(PROGRESS_KEY);};
  const unpack=current=>{
    const entry=JSON.parse(current);
    if(!Number.isSafeInteger(entry.revision)||entry.revision<1||!valid(entry.raw))throw new Error('Invalid progress');
    return entry;
  };
  const readSnapshot=()=>{
    const current=read();
    if(current!==null){
      raw=unpack(current).raw;baseline=current;return;
    }
    const legacy=storage.getItem(LEGACY_SAVE_KEY);
    if(legacy!==null&&!valid(legacy))throw new Error('Invalid legacy progress');
    raw=legacy;legacyAtOpen=legacy;
  };
  const locked=fn=>locks.request(LOCK_NAME,{mode:'exclusive'},fn);
  let openingError='';
  try{
    if(!locks?.request){readSnapshot();openingError='unavailable';}
    else await locked(()=>{
      readSnapshot();
      if(baseline===null&&raw!==null){
        const migrated=JSON.stringify({revision:1,raw});
        try{storage.setItem(PROGRESS_KEY,migrated);baseline=migrated;}
        catch{openingError='unavailable';}
      }
    });
  }catch{unsafe=true;openingError='unavailable';}
  return {
    raw,openingError,
    async write(snapshot){
      if(unsafe||!locks?.request)return 'unavailable';
      try{
        return await locked(()=>{
          const current=read();
          if(current!==baseline)return 'conflict';
          if(current===null&&storage.getItem(LEGACY_SAVE_KEY)!==legacyAtOpen)return 'conflict';
          const previous=current===null?null:unpack(current);
          if(previous?.raw===snapshot)return '';
          const next=JSON.stringify({revision:(previous?.revision||0)+1,raw:snapshot});
          storage.setItem(PROGRESS_KEY,next);
          baseline=next;return '';
        });
      }catch{return 'unavailable';}
    }
  };
}
