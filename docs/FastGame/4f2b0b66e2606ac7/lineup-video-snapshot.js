// Public video snapshot exported from validated SIMBAR pilot rows on 2026-12-01.
import {showcaseYoutubeUrl,youtubeVideoUrl,youtubeSearchUrl} from './showcase.js';
import {SHOWCASE_MUSIC} from './showcase-music.js';

const linkedVideos=new Map(
  [["artist-3","\uc774\ub514\uc5b4\uce20","166gJhFEsKA"],["artist-27","THE DO DO DO\ufffds","6nbgNj2DFns"],["artist-36","AcroBox","argL4zeilyw"],["artist-40","Jammed loony bin","q29bbmtywuM"],["artist-41","\ub9ac\ub380\uc158\uc988","hbEpmEsrguM"],["artist-42","\ud074\ub77c\ud504","RqExiaG9GNE"],["artist-47","\uc18c\uc74c\ubc1c\uad11","EQ6Ff1HnmDI"],["artist-50","TORTIONALS","gzjY8IZ5mBI"],["artist-66","\uc5d0\ub514\uc564\ub354\ube0c\ub9ad\uc2a4","duVN7K4Mzz4"],["artist-323","\ud3f4\ub9ac\uc544\ubaa8\ub9ac","Jer60sy6kLQ"],["artist-623","\uc904\ub77c\uc774\uc6d0\uce20\ubaa8\uc5b4","wjL2-3wLJ9o"],["artist-1465","\ub354 \ud53d\uc2a4","xWnaHokn5Bc"],["artist-3229","\ud601\uc624","-sZ6_IwtAsk"],["artist-4926","\uc2e4\ub9ac\uce74\uac94","A9O5ORlcQS0"],["artist-4944","\ub354 \ubc1c\ub8ec\ud2f0\uc5b4\uc2a4","NLqdF1IF5KM"],["artist-5841","\uc0c8\uc18c\ub144","ifTQkxWYGh8"],["artist-6590","\uac80\uc815\uce58\ub9c8","Yay61n44nA0"]].map(([id,name,video])=>[id,{name,video}])
);

export function lineupVideoLinks(lineup,names,lookupNames=names){
  const ids=Object.fromEntries(lineup.map(id=>{
    const entry=linkedVideos.get(id);
    return [id,entry&&entry.name===lookupNames[id]?entry.video:Object.hasOwn(SHOWCASE_MUSIC.videos,id)?SHOWCASE_MUSIC.videos[id]:null];
  }));
  const playlist=showcaseYoutubeUrl(lineup,{videos:ids});
  const individual=Object.fromEntries(lineup.map(id=>[id,youtubeVideoUrl(ids[id])||youtubeSearchUrl(names[id])]));
  return {playlist,individual,videos:ids};
}
