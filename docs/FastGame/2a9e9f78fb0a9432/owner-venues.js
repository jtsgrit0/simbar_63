// Presentation follows the selected owner; booking venues and save IDs stay stable.
export const OWNER_VENUES=Object.freeze([
  Object.freeze({key:'freebird',file:'venue-freebird.png',background:'seoul-freebird.png',ko:'클럽 프리버드',en:'Club Freebird'}),
  Object.freeze({key:'ff',file:'venue-ff.png',background:'seoul-ff.png',ko:'홍대 FF',en:'Hongdae FF'}),
  Object.freeze({key:'original',file:'venue.png',background:'seoul.png',ko:'기존 베뉴',en:'Original venue'})
]);
export const ownerVenue=owner=>OWNER_VENUES[Number.isInteger(owner)&&owner>=0&&owner<3?owner:2];
export const VENUE_PROPS=Object.freeze({'standing-table':'standing-table.png','standing-stool':'standing-stool.png',
  'freebird-arch':'freebird-arch.png','freebird-wall-table':'freebird-wall-table.png','cocktail-glass':'cocktail-glass.png'});

// Gameplay crowd limits describe these compact rooms, rather than the real
// venues' licensed capacities. The audience builder uses only authored floors.
const zone=(key,x0,z0,x1,z1,weight=1)=>Object.freeze({key,x0,z0,x1,z1,weight});
const seat=(id,x,z,facing)=>Object.freeze({id,x,z,facing});
const waitingSeats=Object.freeze([-3.7,-2.7,-1.7,-.7,.3,1.3].map((z,index)=>
  Object.freeze({id:'freebird-wall-'+index,x:-8.05,z,facing:-Math.PI/2,waitSeconds:12+index*3.2})));
const ffStandingSpots=Object.freeze([[-6.7,3.6],[-4,4.75],[-3.6,.15],[-5.9,-4.8],[-1.7,-5]].flatMap(([x,z],index)=>
  [-.95,.95].map((offset,side)=>Object.freeze({id:'ff-table-'+index+'-guest-'+side,x:x+offset,z:z+.55,
    facing:Math.atan2(5.75-x-offset,3.5-z-.55),behavior:side?'dance':'horns',tableId:'ff-table-'+index}))));
// Retain actor IDs and their former screen-space feet while the removed front
// sofas become standing floor. Wall sofas and their four seats stay authored.
export const PETSOUNDS_STANDING_SPOTS=Object.freeze([[-8.228,-6.7495],[-6.7349,-6.7531],[-3.328,-6.7218]]
  .map(([x,z],index)=>Object.freeze({id:'lounge-'+(index+4),x,z,facing:Math.atan2(5.75-x,3.5-z),behavior:'listen'})));
export const AUDIENCE_VENUES=Object.freeze([
  Object.freeze({key:'freebird',capacity:64,demandMultiplier:1,energy:.75,style:'open-floor',
    entry:Object.freeze({x:-1.12,z:3.6}),
    zones:Object.freeze([zone('front-floor',.7,-5.25,8.7,1.35,1.4),zone('left-social',-8.45,-4.5,-4.4,1.6,1.3),zone('open-floor',-7.8,-5.25,.3,1.05),zone('bar-side',-8.4,2.4,-6.75,5.3,.7)]),seats:waitingSeats}),
  Object.freeze({key:'ff',capacity:80,demandMultiplier:1.2,energy:1,style:'tables-dj',
    zones:Object.freeze([zone('stage-floor',.5,-5.25,8.7,1.35,1.3),zone('table-floor',-6.3,-5.25,-.55,1.35),zone('dj-tables',-8.6,2,-2.3,5.4,1.1)]),seats:Object.freeze([]),standingSpots:ffStandingSpots}),
  Object.freeze({key:'original',capacity:44,demandMultiplier:.8,energy:.35,style:'seated-listening',
    zones:Object.freeze([zone('listening-floor',-.95,-5.25,8.7,1.45)]),
    seats:Object.freeze([
      seat('bar-seat-0',-7.55,-3.15,Math.PI/2),seat('bar-seat-1',-6,-3.15,-Math.PI/2),seat('bar-seat-2',-4.45,-3.15,Math.PI*.2),seat('bar-seat-3',-2.9,-3.15,-Math.PI*.2),
      seat('lounge-0',-8.55,6.4,-Math.PI/2),seat('lounge-1',-7,6.4,Math.PI/2),seat('lounge-2',-4.45,6.4,0),seat('lounge-3',-2.95,6.4,Math.PI/2)
    ]),standingSpots:PETSOUNDS_STANDING_SPOTS})
]);

export const PET_VIP_SEATS=Object.freeze({
  'pet-vip-0':Object.freeze({x:-8.55,z:-7.25,feet:Object.freeze([108,376]),depth:391,direction:'BR'}),
  'pet-vip-1':Object.freeze({x:-5.152,z:-7.128,feet:Object.freeze([217,396]),depth:392,direction:'BL'})
});
