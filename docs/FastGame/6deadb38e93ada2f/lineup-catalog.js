import {playStatsConfig} from './play-stats-config.js';
import {showcaseBand} from './showcase.js';

const maxResults=20,ttl=60_000,cache=new Map();
const genres=new Set(['metal','electronic','rock','punk','pop']);
const text=(x,max)=>typeof x==='string'?x.replace(/[\u0000-\u001f\u007f]/g,'').slice(0,max):'';
const cacheKey=(query,genre)=>query.normalize('NFKC').toLowerCase()+'\n'+(genre||'');
export function cleanLineupResults(rows){
  if(!Array.isArray(rows)||rows.length>maxResults)throw new Error('Invalid lineup results');
  const seen=new Set(),results=[];
  for(const {id,name,alias,genre,showcase_key:key} of rows.filter(x=>x&&typeof x==='object')){
    const display=text(name,120);
    if(!Number.isSafeInteger(id)||id<1||id>10_000_000||!display.trim()||seen.has(id))continue;
    seen.add(id);
    results.push(Object.freeze({id:'artist-'+id,name:display,alias:text(alias,120),genre:genres.has(genre)?genre:'unknown',showcaseKey:showcaseBand(key)?key:null}));
  }
  return Object.freeze(results);
}
export function fetchLineupResults(query,genre,signal){
  query=text(query,70).trim();
  genre=['metal','electronic'].includes(genre)?genre:null;
  if(!query&&!genre)return [];
  return lookup({p_query:query,...(genre?{p_genre:genre}:{})},cacheKey(query,genre),signal);
}
export function fetchLineupPage(after,signal){
  if(!Number.isSafeInteger(after)||after<0||after>10_000_000)throw new RangeError('Invalid lineup cursor');
  return lookup({p_query:'',p_after:after},'page:'+after,signal);
}
async function lookup(payload,key,signal){
  const prior=cache.get(key);
  if(prior?.until>Date.now())return prior.data;
  const ctl=new AbortController();
  const cancel=()=>ctl.abort();
  const timer=setTimeout(cancel,12000);
  if(signal?.aborted)cancel();
  else signal?.addEventListener('abort',cancel,{once:true});
  try{
    const endpoint=new URL('/functions/v1/simbar-lineup-search',playStatsConfig.url);
    const result=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',apikey:playStatsConfig.publishableKey},body:JSON.stringify(payload),credentials:'omit',signal:ctl.signal});
    if(!result.ok)throw new Error('Lineup search unavailable');
    const data=cleanLineupResults(await result.json());
    cache.delete(key);
    cache.set(key,{until:Date.now()+ttl,data});
    if(cache.size>32)cache.delete(cache.keys().next().value);
    return data;
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel);}
}
