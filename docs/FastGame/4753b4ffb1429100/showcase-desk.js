import {mountInstagramPoster} from './instagram-poster.js';
import {SHOWCASE_BANDS,SHOWCASE_LIMIT,showcaseBand,normalizeShowcaseSelection,scheduledSelection} from './showcase.js';
import {fetchLineupPage,fetchLineupResults} from './lineup-catalog.js';
import {lineupGenres,genreArtists,genreEvidence,hasLineupGenres} from './lineup-genre-snapshot.js';
import {lineupVideoLinks} from './lineup-video-snapshot.js';

import {scheduledEvents} from './scheduled-events.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const initial='\u3131\u3132\u3134\u3137\u3138\u3139\u3141\u3142\u3143\u3145\u3146\u3147\u3148\u3149\u314a\u314b\u314c\u314d\u314e';
const key=value=>String(value).normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}\s]/gu,'').replace(/[\u1100-\u1112]/g,c=>initial[c.charCodeAt(0)-0x1100]);
const initials=value=>Array.from(key(value),c=>{const a=c.charCodeAt(0)-0xac00;return a>=0&&a<11172?initial[Math.floor(a/588)]:c;}).join('');
const owners=[
  ['FREEBIRD','Jessy','\uc81c\uc2dc','jessy','owner-female.png','Start with a singer-songwriter. For the closer, find an alternative rock band with a rough guitar sound.','\uc2f1\uc5b4\uc1a1\ub77c\uc774\ud130 \ud55c \ud300\ubd80\ud130 \ucc3e\uc544\ubd10. \uc5bc\ud130\ub108\ud2f0\ube0c \ub77d\uc740 \ubc34\ub4dc \uc0ac\uc6b4\ub4dc\uac00 \uac70\uce5c \ucabd\uc73c\ub85c.'],
  ['CLUB FF','Edison','\uc5d0\ub514\uc2a8','edison','owner-ff.png','Listen to the metal picks first. For hardcore, pick a band whose drummer can drive the whole stage.','\uba54\ud0c8 \ud6c4\ubcf4\ubd80\ud130 \ub4e4\uc5b4\ubd10. \ud558\ub4dc\ucf54\uc5b4\ub294 \ub4dc\ub7fc\uc774 \ubb34\ub300\ub97c \ub04c\uace0 \uac00\ub294 \ud300\uc73c\ub85c.'],
  ['PET SOUNDS','Jaiden','\uc81c\uc774\ub4e0','jaiden','owner-pet.png','Pick one pop act and one jazz act. I want the voices and instruments to fit together.','\ud31d \ud55c \ud300, \uc7ac\uc988 \ud55c \ud300\ubd80\ud130 \uace8\ub77c\ubcf4\uc790. \ubaa9\uc18c\ub9ac\uc640 \uc545\uae30 \uc18c\ub9ac\uac00 \uc798 \uc5b4\uc6b8\ub9ac\uba74 \uc88b\uaca0\uc5b4.']
];
const genres=lineupGenres;
const quickGenres=['all','metal','rock','punk','pop','electronic','jazz','folk','soul','hiphop','blues','unknown'];
const genreName=(id,t)=>{const row=genres.find(r=>r[0]===id);return row?t(row[1],row[2]):'';};
const genreFor=q=>genres.slice(1).find(row=>[row[1],row[2],...(row[3]||[])].some(v=>key(v)===key(q)))?.[0];
const genreOf=band=>band.genre||'unknown';
export const isAppleMobile=()=>/iPhone|iPod|iPad/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
export const scheduleDateKST=(now=Date.now())=>new Date(Number(now)+9*60*60*1000).toISOString().slice(0,10);
export function isUpcomingEvent(event,now=Date.now()){
  // Official end, or a private conservative expiry if no end was announced.
  const end=Date.parse(event?.expiresAt||'');
  if(Number.isFinite(end))return Number(now)<end;
  const day=Date.parse(String(event?.date||'')+'T06:00:00+09:00');
  return Number.isFinite(day)&&Number(now)<day+86400000;
}


/* Vinyl Pop: reflective vinyl records and teal/silver confetti. */
export function jaidenConfetti(){
  const colors=['#a8f3b9','#2bb99c','#8be0d7','#d9e8e4','#7cc99c','#93a9b1'];
  let seed=721;
  const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const parts=[];
  for(let side=0;side<2;side++){
    for(let i=0;i<37;i++){
      const color=colors[i%colors.length],w=3+Math.round(rand()*5),h=5+Math.round(rand()*7);
      const x=(side?560:88)+Math.round((rand()-.5)*22),y=(side?206:156)+Math.round((rand()-.5)*15);
      const dx=Math.round((rand()-.5)*158),dy=-Math.round(42+rand()*113);
      const endX=dx+Math.round((rand()-.5)*44),endY=Math.round(126+rand()*95);
      const spin=Math.round((rand()>.5?1:-1)*(280+rand()*520));
      const delay=(1.05+(i%3)*.13+rand()*.2).toFixed(2),duration=(2.55+rand()*1.6).toFixed(2);
      const r=3+Math.round(rand()*4);
      const shape=i%3!==2?'<circle r="'+r+'" fill="#192a32" stroke="'+color+'" stroke-width="1.25"/><circle r="'+(r*.72).toFixed(1)+'" fill="none" stroke="#8eaaa8" stroke-width=".65"/><circle r="'+(r*.38).toFixed(1)+'" fill="'+color+'"/><circle r=".8" fill="#0e151f"/>':'<path d="M0 0 L'+w+' 1 L'+Math.max(1,w-2)+' '+h+' L0 '+Math.max(1,h-2)+' Z" fill="'+color+'"/>';
      parts.push('<g transform="translate('+x+' '+y+')"><g class="jaiden-confetti-piece" style="--dx:'+dx+'px;--dy:'+dy+'px;--end-x:'+endX+'px;--end-y:'+endY+'px;--spin:'+spin+'deg;--delay:'+delay+'s;--duration:'+duration+'s">'+shape+'</g></g>');
    }
  }
  return '<svg class="jaiden-birthday-confetti" viewBox="0 0 640 360" aria-hidden="true" focusable="false">'+parts.join('')+'</svg>';
}

/* Each crown follows its own original hair silhouette; the rounded rim is part of the accessory. */
export function jaidenCrown(where,asset){
  const office=where==='office';
  const w=office?640:400,h=office?360:350;
  const x=office?282:161,y=office?3:2,cw=office?108:125,ch=office?45:57;
  const path='M3 34 L28 60 L45 6.5 L51 1.5 L69 51 L96 20 L99 24 L89 91 C72 59 32 60 13 100 L10 94 Z';
  const rim='M13 98 C32 60 72 59 89 90 L89 101.5 C72 74 32 75 13 111 Z';
  const crown='<g transform="translate('+x+' '+y+') scale('+(cw/100)+' '+(ch/100)+')">'+
    '<path d="M16 103 C6.5 110 -6.5 134 -10 155" fill="none" stroke="#171019" stroke-width="4" stroke-linecap="round"/>'+
    '<path d="'+rim+'" fill="#19111b" stroke="#4a2934" stroke-width="1.5"/>'+
    '<path d="'+path+'" fill="#180b15" stroke="#75172e" stroke-width="4" stroke-linejoin="round"/>'+
    '<path d="'+path+'" class="jaiden-crown-led" fill="none" stroke="#ff4669" stroke-width="2" stroke-linejoin="round"/>'+
    '<circle cx="51" cy="2" r="1.7" fill="#ffd0d8" class="jaiden-crown-led"/></g>';
  const monitor=office?'<g class="jaiden-monitor-greeting" role="img" aria-label="HAPPY BIRTHDAY, JAIDEN"><image href="'+esc(asset('branding/simbar-title-logo.jpg'))+'" x="65" y="177" width="104" height="77" preserveAspectRatio="xMidYMid meet"/><text x="116" y="269" text-anchor="middle" fill="#eaf6e4" font-size="9.4" font-weight="bold" font-family="system-ui,sans-serif">HAPPY BIRTHDAY, JAIDEN</text></g>':'';
  return '<svg class="jaiden-birthday-crown jaiden-'+where+'-crown" viewBox="0 0 '+w+' '+h+'" aria-hidden="'+(!office)+'" focusable="false">'+monitor+crown+'</svg>';
}

/* Festival letter balloons, with fixed vector glyphs for consistent rendering. */
const jaidenBalloonGlyphs={"24":{"A":"M-6.91 0.19Q-7.49 0.19 -7.84 -0.07Q-8.18 -0.34 -8.26 -0.78Q-8.33 -1.22 -8.09 -1.78L-1.75 -15.82Q-1.44 -16.51 -1 -16.81Q-0.55 -17.11 0.02 -17.11Q0.58 -17.11 1.02 -16.81Q1.46 -16.51 1.78 -15.82L8.14 -1.78Q8.4 -1.22 8.33 -0.77Q8.26 -0.31 7.92 -0.06Q7.58 0.19 7.03 0.19Q6.36 0.19 5.99 -0.13Q5.62 -0.46 5.33 -1.13L3.77 -4.75L5.06 -3.91H-5.06L-3.77 -4.75L-5.3 -1.13Q-5.62 -0.43 -5.95 -0.12Q-6.29 0.19 -6.91 0.19ZM-0.02 -13.58 -3.38 -5.59 -4.01 -6.36H4.01L3.41 -5.59L0.02 -13.58Z","B":"M-4.78 0Q-5.57 0 -5.99 -0.42Q-6.41 -0.84 -6.41 -1.63V-15.29Q-6.41 -16.08 -5.99 -16.5Q-5.57 -16.92 -4.78 -16.92H0.98Q2.76 -16.92 4.01 -16.39Q5.26 -15.86 5.92 -14.88Q6.58 -13.9 6.58 -12.53Q6.58 -10.99 5.69 -9.94Q4.8 -8.88 3.26 -8.52V-8.88Q5.04 -8.62 6.02 -7.54Q7.01 -6.46 7.01 -4.73Q7.01 -2.47 5.48 -1.24Q3.96 0 1.25 0ZM-3.46 -2.33H0.86Q2.5 -2.33 3.26 -2.96Q4.03 -3.6 4.03 -4.87Q4.03 -6.17 3.26 -6.79Q2.5 -7.42 0.86 -7.42H-3.46ZM-3.46 -9.74H0.46Q2.04 -9.74 2.82 -10.36Q3.6 -10.97 3.6 -12.17Q3.6 -13.37 2.82 -13.98Q2.04 -14.59 0.46 -14.59H-3.46Z","D":"M-5.66 0Q-6.46 0 -6.88 -0.42Q-7.3 -0.84 -7.3 -1.63V-15.29Q-7.3 -16.08 -6.88 -16.5Q-6.46 -16.92 -5.66 -16.92H-1.01Q3.24 -16.92 5.56 -14.74Q7.87 -12.55 7.87 -8.47Q7.87 -6.43 7.28 -4.86Q6.7 -3.29 5.56 -2.21Q4.42 -1.13 2.77 -0.56Q1.13 0 -1.01 0ZM-4.22 -2.54H-1.2Q0.29 -2.54 1.38 -2.92Q2.47 -3.29 3.2 -4.02Q3.94 -4.75 4.3 -5.87Q4.66 -6.98 4.66 -8.47Q4.66 -11.45 3.19 -12.91Q1.73 -14.38 -1.2 -14.38H-4.22Z","H":"M-5.89 0.19Q-6.64 0.19 -7.03 -0.23Q-7.43 -0.65 -7.43 -1.39V-15.53Q-7.43 -16.3 -7.03 -16.7Q-6.64 -17.11 -5.89 -17.11Q-5.15 -17.11 -4.75 -16.7Q-4.36 -16.3 -4.36 -15.53V-9.86H4.36V-15.53Q4.36 -16.3 4.75 -16.7Q5.15 -17.11 5.89 -17.11Q6.64 -17.11 7.03 -16.7Q7.43 -16.3 7.43 -15.53V-1.39Q7.43 -0.65 7.03 -0.23Q6.64 0.19 5.89 0.19Q5.15 0.19 4.75 -0.23Q4.36 -0.65 4.36 -1.39V-7.3H-4.36V-1.39Q-4.36 -0.65 -4.74 -0.23Q-5.12 0.19 -5.89 0.19Z","I":"M0 0.19Q-0.74 0.19 -1.14 -0.23Q-1.54 -0.65 -1.54 -1.39V-15.53Q-1.54 -16.3 -1.14 -16.7Q-0.74 -17.11 0 -17.11Q0.74 -17.11 1.14 -16.7Q1.54 -16.3 1.54 -15.53V-1.39Q1.54 -0.65 1.15 -0.23Q0.77 0.19 0 0.19Z","P":"M-4.44 0.19Q-5.18 0.19 -5.58 -0.23Q-5.98 -0.65 -5.98 -1.39V-15.36Q-5.98 -16.13 -5.57 -16.52Q-5.16 -16.92 -4.42 -16.92H1.37Q4.15 -16.92 5.66 -15.53Q7.18 -14.14 7.18 -11.64Q7.18 -9.14 5.66 -7.74Q4.15 -6.34 1.37 -6.34H-2.9V-1.39Q-2.9 -0.65 -3.29 -0.23Q-3.67 0.19 -4.44 0.19ZM-2.9 -8.76H0.89Q2.52 -8.76 3.36 -9.49Q4.2 -10.22 4.2 -11.64Q4.2 -13.06 3.36 -13.78Q2.52 -14.5 0.89 -14.5H-2.9Z","R":"M-4.85 0.19Q-5.59 0.19 -5.99 -0.23Q-6.38 -0.65 -6.38 -1.39V-15.36Q-6.38 -16.13 -5.98 -16.52Q-5.57 -16.92 -4.82 -16.92H0.96Q3.74 -16.92 5.26 -15.59Q6.77 -14.26 6.77 -11.86Q6.77 -10.3 6.08 -9.17Q5.4 -8.04 4.1 -7.44Q2.81 -6.84 0.96 -6.84L1.18 -7.2H1.97Q2.95 -7.2 3.68 -6.72Q4.42 -6.24 4.97 -5.21L6.77 -1.87Q7.06 -1.37 7.03 -0.89Q7.01 -0.41 6.67 -0.11Q6.34 0.19 5.69 0.19Q5.04 0.19 4.63 -0.08Q4.22 -0.36 3.91 -0.94L1.49 -5.4Q1.06 -6.22 0.47 -6.49Q-0.12 -6.77 -1.03 -6.77H-3.31V-1.39Q-3.31 -0.65 -3.7 -0.23Q-4.08 0.19 -4.85 0.19ZM-3.31 -9.05H0.43Q2.09 -9.05 2.94 -9.73Q3.79 -10.42 3.79 -11.78Q3.79 -13.13 2.94 -13.81Q2.09 -14.5 0.43 -14.5H-3.31Z","T":"M0.01 0.19Q-0.73 0.19 -1.13 -0.23Q-1.52 -0.65 -1.52 -1.39V-14.35H-6.2Q-6.83 -14.35 -7.18 -14.7Q-7.52 -15.05 -7.52 -15.65Q-7.52 -16.27 -7.18 -16.6Q-6.83 -16.92 -6.2 -16.92H6.23Q6.85 -16.92 7.2 -16.6Q7.55 -16.27 7.55 -15.65Q7.55 -15.05 7.2 -14.7Q6.85 -14.35 6.23 -14.35H1.55V-1.39Q1.55 -0.65 1.16 -0.23Q0.78 0.19 0.01 0.19Z","Y":"M0 0.19Q-0.74 0.19 -1.14 -0.23Q-1.54 -0.65 -1.54 -1.42V-8.71L-0.89 -6.86L-6.67 -15Q-6.98 -15.43 -6.95 -15.92Q-6.91 -16.42 -6.55 -16.76Q-6.19 -17.11 -5.54 -17.11Q-5.06 -17.11 -4.67 -16.87Q-4.27 -16.63 -3.91 -16.13L0.38 -10.03H-0.29L4.03 -16.13Q4.42 -16.66 4.78 -16.88Q5.14 -17.11 5.66 -17.11Q6.29 -17.11 6.64 -16.79Q6.98 -16.46 7 -15.98Q7.01 -15.5 6.65 -14.98L0.91 -6.86L1.54 -8.71V-1.42Q1.54 0.19 0 0.19Z"},"33":{"A":"M-9.5 0.26Q-10.3 0.26 -10.77 -0.1Q-11.25 -0.46 -11.35 -1.07Q-11.45 -1.68 -11.12 -2.44L-2.41 -21.75Q-1.98 -22.7 -1.37 -23.12Q-0.76 -23.53 0.03 -23.53Q0.79 -23.53 1.4 -23.12Q2.01 -22.7 2.44 -21.75L11.19 -2.44Q11.55 -1.68 11.45 -1.06Q11.35 -0.43 10.89 -0.08Q10.43 0.26 9.67 0.26Q8.75 0.26 8.23 -0.18Q7.72 -0.63 7.33 -1.55L5.18 -6.53L6.96 -5.38H-6.96L-5.18 -6.53L-7.29 -1.55Q-7.72 -0.59 -8.18 -0.17Q-8.65 0.26 -9.5 0.26ZM-0.03 -18.68 -4.65 -7.69 -5.51 -8.75H5.51L4.69 -7.69L0.03 -18.68Z","B":"M-6.57 0Q-7.66 0 -8.23 -0.58Q-8.81 -1.16 -8.81 -2.24V-21.02Q-8.81 -22.11 -8.23 -22.69Q-7.66 -23.27 -6.57 -23.27H1.35Q3.79 -23.27 5.51 -22.54Q7.23 -21.81 8.13 -20.46Q9.04 -19.11 9.04 -17.23Q9.04 -15.11 7.82 -13.66Q6.6 -12.21 4.49 -11.71V-12.21Q6.93 -11.85 8.28 -10.36Q9.64 -8.88 9.64 -6.5Q9.64 -3.4 7.54 -1.7Q5.45 0 1.72 0ZM-4.75 -3.2H1.19Q3.43 -3.2 4.49 -4.08Q5.54 -4.95 5.54 -6.7Q5.54 -8.48 4.49 -9.34Q3.43 -10.2 1.19 -10.2H-4.75ZM-4.75 -13.4H0.63Q2.8 -13.4 3.88 -14.24Q4.95 -15.08 4.95 -16.73Q4.95 -18.38 3.88 -19.22Q2.8 -20.06 0.63 -20.06H-4.75Z","D":"M-7.79 0Q-8.88 0 -9.45 -0.58Q-10.03 -1.16 -10.03 -2.24V-21.02Q-10.03 -22.11 -9.45 -22.69Q-8.88 -23.27 -7.79 -23.27H-1.39Q4.46 -23.27 7.64 -20.26Q10.82 -17.26 10.82 -11.65Q10.82 -8.84 10.02 -6.68Q9.21 -4.52 7.64 -3.04Q6.07 -1.55 3.81 -0.78Q1.55 0 -1.39 0ZM-5.81 -3.5H-1.65Q0.4 -3.5 1.9 -4.01Q3.4 -4.52 4.41 -5.53Q5.41 -6.53 5.91 -8.07Q6.4 -9.6 6.4 -11.65Q6.4 -15.74 4.39 -17.75Q2.38 -19.77 -1.65 -19.77H-5.81Z","H":"M-8.1 0.26Q-9.12 0.26 -9.67 -0.31Q-10.21 -0.89 -10.21 -1.91V-21.35Q-10.21 -22.41 -9.67 -22.97Q-9.12 -23.53 -8.1 -23.53Q-7.08 -23.53 -6.53 -22.97Q-5.99 -22.41 -5.99 -21.35V-13.56H5.99V-21.35Q5.99 -22.41 6.53 -22.97Q7.08 -23.53 8.1 -23.53Q9.12 -23.53 9.67 -22.97Q10.21 -22.41 10.21 -21.35V-1.91Q10.21 -0.89 9.67 -0.31Q9.12 0.26 8.1 0.26Q7.08 0.26 6.53 -0.31Q5.99 -0.89 5.99 -1.91V-10.03H-5.99V-1.91Q-5.99 -0.89 -6.52 -0.31Q-7.05 0.26 -8.1 0.26Z","I":"M0 0.26Q-1.02 0.26 -1.57 -0.31Q-2.11 -0.89 -2.11 -1.91V-21.35Q-2.11 -22.41 -1.57 -22.97Q-1.02 -23.53 0 -23.53Q1.02 -23.53 1.57 -22.97Q2.11 -22.41 2.11 -21.35V-1.91Q2.11 -0.89 1.58 -0.31Q1.06 0.26 0 0.26Z","P":"M-6.11 0.26Q-7.13 0.26 -7.67 -0.31Q-8.22 -0.89 -8.22 -1.91V-21.12Q-8.22 -22.18 -7.66 -22.72Q-7.1 -23.27 -6.07 -23.27H1.88Q5.71 -23.27 7.79 -21.35Q9.87 -19.44 9.87 -16Q9.87 -12.57 7.79 -10.64Q5.71 -8.71 1.88 -8.71H-3.99V-1.91Q-3.99 -0.89 -4.52 -0.31Q-5.05 0.26 -6.11 0.26ZM-3.99 -12.04H1.22Q3.46 -12.04 4.62 -13.05Q5.78 -14.06 5.78 -16Q5.78 -17.95 4.62 -18.94Q3.46 -19.93 1.22 -19.93H-3.99Z","R":"M-6.67 0.26Q-7.69 0.26 -8.23 -0.31Q-8.78 -0.89 -8.78 -1.91V-21.12Q-8.78 -22.18 -8.22 -22.72Q-7.66 -23.27 -6.63 -23.27H1.32Q5.15 -23.27 7.23 -21.43Q9.31 -19.6 9.31 -16.3Q9.31 -14.16 8.37 -12.61Q7.42 -11.05 5.64 -10.23Q3.86 -9.41 1.32 -9.41L1.62 -9.9H2.71Q4.06 -9.9 5.07 -9.24Q6.07 -8.58 6.83 -7.16L9.31 -2.57Q9.7 -1.88 9.67 -1.22Q9.64 -0.56 9.17 -0.15Q8.71 0.26 7.82 0.26Q6.93 0.26 6.37 -0.12Q5.81 -0.49 5.38 -1.29L2.05 -7.43Q1.45 -8.55 0.64 -8.93Q-0.17 -9.31 -1.42 -9.31H-4.55V-1.91Q-4.55 -0.89 -5.08 -0.31Q-5.61 0.26 -6.67 0.26ZM-4.55 -12.44H0.59Q2.87 -12.44 4.04 -13.38Q5.21 -14.32 5.21 -16.2Q5.21 -18.05 4.04 -18.99Q2.87 -19.93 0.59 -19.93H-4.55Z","T":"M0.02 0.26Q-1.01 0.26 -1.55 -0.31Q-2.1 -0.89 -2.1 -1.91V-19.73H-8.53Q-9.39 -19.73 -9.87 -20.21Q-10.35 -20.69 -10.35 -21.52Q-10.35 -22.37 -9.87 -22.82Q-9.39 -23.27 -8.53 -23.27H8.56Q9.42 -23.27 9.9 -22.82Q10.38 -22.37 10.38 -21.52Q10.38 -20.69 9.9 -20.21Q9.42 -19.73 8.56 -19.73H2.13V-1.91Q2.13 -0.89 1.6 -0.31Q1.07 0.26 0.02 0.26Z","Y":"M0 0.26Q-1.02 0.26 -1.57 -0.31Q-2.11 -0.89 -2.11 -1.95V-11.98L-1.22 -9.44L-9.17 -20.62Q-9.6 -21.22 -9.55 -21.9Q-9.5 -22.57 -9.01 -23.05Q-8.51 -23.53 -7.62 -23.53Q-6.96 -23.53 -6.42 -23.2Q-5.87 -22.87 -5.38 -22.18L0.53 -13.79H-0.4L5.54 -22.18Q6.07 -22.9 6.57 -23.22Q7.06 -23.53 7.79 -23.53Q8.65 -23.53 9.12 -23.08Q9.6 -22.64 9.62 -21.98Q9.64 -21.32 9.14 -20.59L1.25 -9.44L2.11 -11.98V-1.95Q2.11 0.26 0 0.26Z"},"42":{"A":"M-12.1 0.34Q-13.1 0.34 -13.71 -0.13Q-14.32 -0.59 -14.45 -1.37Q-14.57 -2.14 -14.15 -3.11L-3.07 -27.68Q-2.52 -28.9 -1.74 -29.42Q-0.97 -29.95 0.04 -29.95Q1.01 -29.95 1.79 -29.42Q2.56 -28.9 3.11 -27.68L14.24 -3.11Q14.7 -2.14 14.57 -1.34Q14.45 -0.55 13.86 -0.11Q13.27 0.34 12.31 0.34Q11.13 0.34 10.48 -0.23Q9.83 -0.8 9.32 -1.97L6.59 -8.32L8.86 -6.85H-8.86L-6.59 -8.32L-9.28 -1.97Q-9.83 -0.76 -10.42 -0.21Q-11 0.34 -12.1 0.34ZM-0.04 -23.77 -5.92 -9.79 -7.01 -11.13H7.01L5.96 -9.79L0.04 -23.77Z","B":"M-8.36 0Q-9.74 0 -10.48 -0.74Q-11.21 -1.47 -11.21 -2.86V-26.75Q-11.21 -28.14 -10.48 -28.88Q-9.74 -29.61 -8.36 -29.61H1.72Q4.83 -29.61 7.01 -28.69Q9.2 -27.76 10.35 -26.04Q11.51 -24.32 11.51 -21.92Q11.51 -19.24 9.95 -17.39Q8.4 -15.54 5.71 -14.91V-15.54Q8.82 -15.08 10.54 -13.19Q12.26 -11.3 12.26 -8.27Q12.26 -4.33 9.6 -2.16Q6.93 0 2.18 0ZM-6.05 -4.07H1.51Q4.37 -4.07 5.71 -5.19Q7.06 -6.3 7.06 -8.53Q7.06 -10.79 5.71 -11.89Q4.37 -12.98 1.51 -12.98H-6.05ZM-6.05 -17.05H0.8Q3.57 -17.05 4.94 -18.12Q6.3 -19.19 6.3 -21.29Q6.3 -23.39 4.94 -24.47Q3.57 -25.54 0.8 -25.54H-6.05Z","D":"M-9.91 0Q-11.3 0 -12.03 -0.74Q-12.77 -1.47 -12.77 -2.86V-26.75Q-12.77 -28.14 -12.03 -28.88Q-11.3 -29.61 -9.91 -29.61H-1.76Q5.67 -29.61 9.72 -25.79Q13.78 -21.97 13.78 -14.83Q13.78 -11.26 12.75 -8.51Q11.72 -5.75 9.72 -3.86Q7.73 -1.97 4.85 -0.99Q1.97 0 -1.76 0ZM-7.39 -4.45H-2.1Q0.5 -4.45 2.41 -5.1Q4.33 -5.75 5.61 -7.04Q6.89 -8.32 7.52 -10.27Q8.15 -12.22 8.15 -14.83Q8.15 -20.03 5.59 -22.6Q3.02 -25.16 -2.1 -25.16H-7.39Z","H":"M-10.31 0.34Q-11.61 0.34 -12.31 -0.4Q-13 -1.13 -13 -2.44V-27.17Q-13 -28.52 -12.31 -29.23Q-11.61 -29.95 -10.31 -29.95Q-9.01 -29.95 -8.32 -29.23Q-7.62 -28.52 -7.62 -27.17V-17.26H7.62V-27.17Q7.62 -28.52 8.32 -29.23Q9.01 -29.95 10.31 -29.95Q11.61 -29.95 12.31 -29.23Q13 -28.52 13 -27.17V-2.44Q13 -1.13 12.31 -0.4Q11.61 0.34 10.31 0.34Q9.01 0.34 8.32 -0.4Q7.62 -1.13 7.62 -2.44V-12.77H-7.62V-2.44Q-7.62 -1.13 -8.29 -0.4Q-8.97 0.34 -10.31 0.34Z","I":"M0 0.34Q-1.3 0.34 -2 -0.4Q-2.69 -1.13 -2.69 -2.44V-27.17Q-2.69 -28.52 -2 -29.23Q-1.3 -29.95 0 -29.95Q1.3 -29.95 2 -29.23Q2.69 -28.52 2.69 -27.17V-2.44Q2.69 -1.13 2.02 -0.4Q1.34 0.34 0 0.34Z","P":"M-7.77 0.34Q-9.07 0.34 -9.77 -0.4Q-10.46 -1.13 -10.46 -2.44V-26.88Q-10.46 -28.22 -9.74 -28.92Q-9.03 -29.61 -7.73 -29.61H2.39Q7.27 -29.61 9.91 -27.17Q12.56 -24.74 12.56 -20.37Q12.56 -16 9.91 -13.55Q7.27 -11.09 2.39 -11.09H-5.08V-2.44Q-5.08 -1.13 -5.75 -0.4Q-6.43 0.34 -7.77 0.34ZM-5.08 -15.33H1.55Q4.41 -15.33 5.88 -16.61Q7.35 -17.89 7.35 -20.37Q7.35 -22.85 5.88 -24.11Q4.41 -25.37 1.55 -25.37H-5.08Z","R":"M-8.48 0.34Q-9.79 0.34 -10.48 -0.4Q-11.17 -1.13 -11.17 -2.44V-26.88Q-11.17 -28.22 -10.46 -28.92Q-9.74 -29.61 -8.44 -29.61H1.68Q6.55 -29.61 9.2 -27.28Q11.84 -24.95 11.84 -20.75Q11.84 -18.02 10.65 -16.04Q9.45 -14.07 7.18 -13.02Q4.91 -11.97 1.68 -11.97L2.06 -12.6H3.44Q5.17 -12.6 6.45 -11.76Q7.73 -10.92 8.69 -9.11L11.84 -3.28Q12.35 -2.39 12.31 -1.55Q12.26 -0.71 11.68 -0.19Q11.09 0.34 9.95 0.34Q8.82 0.34 8.11 -0.15Q7.39 -0.63 6.85 -1.64L2.6 -9.45Q1.85 -10.88 0.82 -11.36Q-0.21 -11.84 -1.81 -11.84H-5.8V-2.44Q-5.8 -1.13 -6.47 -0.4Q-7.14 0.34 -8.48 0.34ZM-5.8 -15.83H0.76Q3.65 -15.83 5.15 -17.03Q6.64 -18.23 6.64 -20.62Q6.64 -22.97 5.15 -24.17Q3.65 -25.37 0.76 -25.37H-5.8Z","T":"M0.02 0.34Q-1.28 0.34 -1.97 -0.4Q-2.67 -1.13 -2.67 -2.44V-25.12H-10.86Q-11.95 -25.12 -12.56 -25.73Q-13.17 -26.33 -13.17 -27.38Q-13.17 -28.48 -12.56 -29.04Q-11.95 -29.61 -10.86 -29.61H10.9Q11.99 -29.61 12.6 -29.04Q13.21 -28.48 13.21 -27.38Q13.21 -26.33 12.6 -25.73Q11.99 -25.12 10.9 -25.12H2.71V-2.44Q2.71 -1.13 2.04 -0.4Q1.37 0.34 0.02 0.34Z","Y":"M0 0.34Q-1.3 0.34 -2 -0.4Q-2.69 -1.13 -2.69 -2.48V-15.25L-1.55 -12.01L-11.68 -26.25Q-12.22 -27.01 -12.16 -27.87Q-12.1 -28.73 -11.47 -29.34Q-10.84 -29.95 -9.7 -29.95Q-8.86 -29.95 -8.17 -29.53Q-7.48 -29.11 -6.85 -28.22L0.67 -17.56H-0.5L7.06 -28.22Q7.73 -29.15 8.36 -29.55Q8.99 -29.95 9.91 -29.95Q11 -29.95 11.61 -29.38Q12.22 -28.81 12.24 -27.97Q12.26 -27.13 11.63 -26.21L1.6 -12.01L2.69 -15.25V-2.48Q2.69 0.34 0 0.34Z"}};
export function jaidenBalloons(where,age=0){
  const office=where==='office';
  const width=office?640:400,height=office?360:350;
  const blocks=office?
    [{word:'HAPPY',left:22,top:60,step:35,size:42},{word:'BIRTHDAY',left:420,top:57,step:26,size:33}]:
    [{word:'HAPPY',left:17,top:83,step:26,size:33},{word:'BIRTHDAY',left:9,top:126,step:18.8,size:24}];
  let n=0,letters='';
  const prefix='jaiden-'+where;
  const colors={
    teal:['#e2fff4','#91e4c3','#309f82','#125e4e','#83d3bd','#276d60'],
    silver:['#f9fffc','#dbe7e5','#809d9b','#e3f0eb','#738d8e'],
    green:['#f2ffdc','#b4eda0','#388e56','#b9e8ab','#326542']
  };
  const gradient=(key,stops,offsets)=>'<linearGradient id="'+prefix+'-'+key+'" x1="0" y1="0" x2=".65" y2="1">'+stops.map((c,i)=>'<stop offset="'+offsets[i]+'" stop-color="'+c+'"/>').join('')+'</linearGradient>';
  const defs=gradient('teal',colors.teal,[0,.16,.38,.65,.88,1])+gradient('silver',colors.silver,[0,.27,.57,.83,1])+gradient('green',colors.green,[0,.27,.57,.84,1])+
    '<linearGradient id="'+prefix+'-shine" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".9"/><stop offset=".42" stop-color="#fff" stop-opacity=".18"/><stop offset=".65" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#d9fff2" stop-opacity=".65"/></linearGradient>';
  for(const b of blocks)Array.from(b.word).forEach((c,i)=>{
    const j=n++,color=j%4===0?'green':j%4===2?'silver':'teal',x=b.left+i*b.step+b.step/2,y=b.top+Math.sin(i*1.5)*4;
    const fill='url(#'+prefix+'-'+color+')',d=jaidenBalloonGlyphs[b.size][c];
    const delay=(-j*.32-Math.max(0,age)).toFixed(3);
    letters+='<g transform="translate('+x+' '+y+')"><g class="jaiden-letter-float" style="--rise:'+(-4-j%4)+'px;--lean:'+(j%2?4:-4)+'deg;--letter-delay:'+delay+'s;--letter-speed:'+(3.3+j%4*.31)+'s">'+
      '<path d="M-2 3 L2 3 L4 8 L-4 8 Z" fill="'+fill+'"/><path d="M0 9 Q4 15 0 20 T2 28" fill="none" stroke="#bceadd" stroke-opacity=".8" stroke-width=".95"/>'+
      '<path d="'+d+'" fill="'+fill+'" stroke="'+fill+'" stroke-width="3.2" stroke-linejoin="round" paint-order="stroke fill"/>'+
      '<path d="'+d+'" transform="translate(0 -.6)" fill="none" stroke="url(#'+prefix+'-shine)" stroke-width="1.15" stroke-linejoin="round"/></g></g>';
  });
  return '<svg class="jaiden-birthday-letters jaiden-'+where+'-letters" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="HAPPY BIRTHDAY" focusable="false"><defs>'+defs+'</defs>'+letters+'</svg>';
}

function planningRoomArtwork(art,asset,label,birthdayAnimation){
  const base='<img class="monitor-office-art" src="'+esc(asset('office/desk-'+art+'.png'))+'" alt="'+esc(label)+'">';
  if(art!=='jaiden')return base;
  return '<div class="jaiden-birthday-scene">'+base+jaidenCrown('office',asset)+
    (birthdayAnimation?jaidenConfetti():'')+jaidenBalloons('office')+'</div>';
}

export function createShowcaseDesk({host,t,asset,owner,canLaunch,canUseLineupDefaults,hidePreparation,launch,booking,info}){
  const dialog=document.createElement('section');
  dialog.hidden=true;
  dialog.className='showcase-dialog showcase-monitor showcase-room';
  host.append(dialog);
  const apple=isAppleMobile(),mobile=apple||navigator.userAgentData?.platform==='Android'||/\bAndroid\b/i.test(navigator.userAgent);
  let tab='lineup',scheduleId='',importedSchedule=null,locale='',ownerAt=-1,bookingSignature='',operationSignature='';
  let selected=[],genre='all',query='',prepared=null,externalAudio=false,revision=0,showSearchLinks=false;
  let lastReady=null,lastPanel=null;
  let birthdayShown=false;
  const picked=new Map();
  const directoryCount=8234,pageSize=20,alphabeticalCursorBase=1_000_000;
  const browsing=()=>!query.trim()&&genre==='all';
  const activeFilter=()=>genreFor(query)||genre;
  const genreBrowse=()=>!['all','unknown'].includes(activeFilter());
  const paged=()=>browsing()||genreBrowse();
  let filteredCount=0,sourceCounts=[0,0,0],pageIndex=0,remote=[],searchState='',searchTicket=0,searchTimer=0,searchAbort=null;
  const pageCursor=()=>alphabeticalCursorBase+pageIndex*pageSize;
  const total=()=>genreBrowse()?filteredCount:directoryCount;
  const canBrowseNext=()=>searchState==='ready'&&remote.length===pageSize&&(pageIndex+1)*pageSize<total();
  const order=()=>selected.slice(0,SHOWCASE_LIMIT);
  const label=id=>{const b=showcaseBand(id);return b?t(b.en,b.ko):picked.get(id)?.name||'';};
  const button=(kind,label,extra='')=>'<button type="button" data-monitor="'+kind+'" '+extra+'>'+label+'</button>';
  function result(){
    const fromQuery=genreFor(query),filter=fromQuery||genre,q=key(query);
    const local=SHOWCASE_BANDS.filter(b=>(filter==='all'||filter===genreOf(b))&&(!q||fromQuery||[key(b.en),key(b.ko),initials(b.ko)].some(v=>v.includes(q))));
    const hits=new Map();
    for(const entry of remote){
      const official=showcaseBand(entry.showcaseKey);
      if(filter==='unknown'&&(hasLineupGenres(entry.id)||(official?genreOf(official):entry.genre)!=='unknown'))continue;
      const id=entry.id;
      if(!hits.has(id))hits.set(id,entry);
    }
    if(searchState==='error'&&!hits.size)for(const b of local)hits.set(b.id,b);
    for(const tab of dialog.querySelectorAll('[data-genre]'))tab.setAttribute('aria-pressed',tab.dataset.genre===filter);
    dialog.querySelector('[data-genre-detail]').value=filter==='all'?'':filter;
    const pager=dialog.querySelector('.monitor-pagination');
    pager.hidden=(!paged()||!total())&&searchState!=='error';
    pager.querySelector('[data-monitor=prevPage]').disabled=pageIndex===0||searchState==='loading';
    pager.querySelector('[data-monitor=nextPage]').disabled=!canBrowseNext();
    pager.querySelector('[data-monitor=retrySearch]').hidden=searchState!=='error';
    for(const b of pager.querySelectorAll('[data-page-control]'))b.hidden=!paged();
    pager.querySelector('.monitor-page-number').textContent=(pageIndex+1)+' / '+Math.max(1,Math.ceil(total()/pageSize));
    const list=dialog.querySelector('.monitor-results'),old=document.activeElement?.dataset.showcaseBand;
    list.replaceChildren();
    const rows=[...hits].slice(0,20);
    list.innerHTML=rows.length?rows.map(([id,b])=>{
      const official=showcaseBand(id),name=official?t(b.en,b.ko):b.name;
      const i=selected.indexOf(id),marked=i>=0;
      return button('toggle','<span>'+esc(name)+'</span>','data-showcase-band="'+id+'" title="'+esc(name)+'" aria-pressed="'+marked+'" '+(!marked&&selected.length>=SHOWCASE_LIMIT?'disabled':''));
    }).join(''):'<p>'+t(searchState==='loading'?'Searching the artist catalog.':'No matches in this filter.',searchState==='loading'?'\uc544\ud2f0\uc2a4\ud2b8 \uba85\ub2e8\uc744 \uac80\uc0c9 \uc911\uc774\uc5d0\uc694.':'\ud574\ub2f9 \uc870\uac74\uc758 \uac80\uc0c9 \uacb0\uacfc\uac00 \uc5c6\uc5b4\uc694.')+'</p>';
    dialog.querySelector('.monitor-directory').textContent=searchState==='error'?t('The full directory did not load. Try the search again.','\uc804\uccb4 \uba85\ub2e8\uc744 \ubd88\ub7ec\uc624\uc9c0 \ubabb\ud588\uc5b4\uc694. \ub2e4\uc2dc \uac80\uc0c9\ud574\uc8fc\uc138\uc694.'):
      searchState==='loading'?t('Searching 8,234 artist records','\uc544\ud2f0\uc2a4\ud2b8 8,234\uac1c \uac80\uc0c9 \uc911'):
      genreBrowse()?t(filteredCount+' matches / artist '+sourceCounts[0]+' / work '+sourceCounts[1]+' / reference '+sourceCounts[2],
        filteredCount+'\uac1c \u00b7 \uc18c\uac1c '+sourceCounts[0]+' \u00b7 \uc791\ud488 '+sourceCounts[1]+' \u00b7 \ucc38\uace0 '+sourceCounts[2]):
      browsing()?t('8,234 artists / Korean alphabetical order','\uc544\ud2f0\uc2a4\ud2b8 8,234\uac1c \u00b7 \uac00\ub098\ub2e4\uc21c'):
      t('8,234 artist records searchable. Up to 20 matches shown.','\uc544\ud2f0\uc2a4\ud2b8 8,234\uac1c \uac80\uc0c9 \u00b7 \uacb0\uacfc \ucd5c\ub300 20\uac1c');
    if(old&&/^[a-z0-9-]+$/.test(old))list.querySelector('[data-showcase-band="'+old+'"]')?.focus({preventScroll:true});
  }
  function stopSearch(){
    searchTicket++;clearTimeout(searchTimer);searchAbort?.abort();searchAbort=null;
  }
  function queueSearch(){
    stopSearch();remote=[];
    const q=query.trim(),fromQuery=genreFor(q),filter=fromQuery||genre;
    const term=fromQuery?'':q;
    if(genreBrowse()){
      const rows=genreArtists(filter,key(term),key);
      filteredCount=rows.length;sourceCounts=genreEvidence(rows,filter);
      remote=rows.slice(pageIndex*pageSize,(pageIndex+1)*pageSize);
      searchState='ready';result();
      dialog.querySelector('.monitor-results').scrollTop=0;
      return;
    }
    const browse=browsing(),after=pageCursor();
    if(!browse&&!term){searchState='';result();return;}
    const ticket=searchTicket;searchState='loading';result();
    searchTimer=setTimeout(async()=>{
      const ctrl=new AbortController();searchAbort=ctrl;
      try{
        const data=await (browse?fetchLineupPage(after,ctrl.signal):fetchLineupResults(term,null,ctrl.signal));
        if(ticket!==searchTicket||dialog.hidden)return;
        remote=data;searchState='ready';result();
        dialog.querySelector('.monitor-results').scrollTop=0;
      }catch{
        if(ticket!==searchTicket||dialog.hidden)return;
        searchState='error';result();
      }
    },170);
  }
  const startState=()=>{
    const needsDefaults=!canLaunch(),defaults=needsDefaults&&canUseLineupDefaults();
    return {selection:prepared,defaults,allowed:!!prepared&&(!needsDefaults||defaults)};
  };
  const videoLinks=lineup=>prepared?lineupVideoLinks(lineup,prepared.names,Object.fromEntries(lineup.map(id=>[id,picked.get(id)?.name]))):null;
  function lower(){
    const lineup=order(),linksByAct=videoLinks(lineup),start=startState();
    const playlist=linksByAct?.playlist,url=playlist||linksByAct?.individual[lineup[0]];
    dialog.querySelector('.monitor-slots').innerHTML=Array.from({length:SHOWCASE_LIMIT},(_,i)=>{const id=lineup[i];return '<li><small>0'+(i+1)+'</small><strong title="'+esc(id?label(id):'')+'">'+(id?esc(label(id)):t('Open slot','\ube48 \uc790\ub9ac'))+'</strong>'+(id?'<div class="monitor-edits">'+button('up','&#9664;','data-pos="'+i+'" aria-label="'+esc(t('Move earlier','\uc55e\uc73c\ub85c'))+'" '+(i===0?'disabled':''))+button('down','&#9654;','data-pos="'+i+'" aria-label="'+esc(t('Move later','\ub4a4\ub85c'))+'" '+(i===lineup.length-1?'disabled':''))+button('remove','&times;','data-pos="'+i+'" aria-label="'+esc(t('Remove','\uc81c\uc678')+' '+label(id))+'"')+'</div>':'')+'</li>';}).join('');
    dialog.querySelector('.monitor-count').textContent=lineup.length+' / '+SHOWCASE_LIMIT;
    const ready=!!url;
    const status=!start.selection?t('Choose one to five acts from the directory.','\uac80\uc0c9 \uacb0\uacfc\uc5d0\uc11c 1~5\ud300\uc744 \uc120\ud0dd\ud558\uc138\uc694.'):
      ready?t('Start the show now, with or without YouTube.','\uacf5\uc5f0\uc744 \ubc14\ub85c \uc2dc\uc791\ud560 \uc218 \uc788\uc5b4\uc694. YouTube\ub294 \uc120\ud0dd \uc0ac\ud56d\uc785\ub2c8\ub2e4.'):t('You can start the show now.','\uacf5\uc5f0\uc744 \ubc14\ub85c \uc2dc\uc791\ud560 \uc218 \uc788\uc5b4\uc694.');
    dialog.querySelector('[data-showcase-status]').textContent=status;
    const link=dialog.querySelector('[data-showcase-youtube]');
    link.hidden=!ready;
    if(ready)link.href=url;else link.removeAttribute('href');
    link.textContent=playlist&&lineup.length>1?t('Open YouTube playlist','YouTube \uc7ac\uc0dd\ubaa9\ub85d \uc5f4\uae30'):t('Open YouTube link','YouTube \ub9c1\ud06c \uc5f4\uae30');
    const showcaseStart=dialog.querySelector('[data-showcase-launch]');
    showcaseStart.hidden=!lineup.length;showcaseStart.disabled=!start.allowed;
    dialog.querySelector('[data-monitor-prep]').hidden=hidePreparation()||canLaunch()||start.defaults;
    const individual=dialog.querySelector('.monitor-video-fallback'),links=individual.querySelector('.showcase-links');
    individual.hidden=tab!=='lineup'||!!info().operation||!ready||lineup.length<2;
    if(showSearchLinks&&!individual.hidden)individual.open=true;
    else if(!showSearchLinks)individual.open=false;
    if(links.dataset.revision!==String(revision)){
      links.dataset.revision=String(revision);
      links.innerHTML=ready?lineup.map(id=>'<a href="'+esc(linksByAct.individual[id])+'" data-showcase-youtube-act target="_blank" rel="noopener noreferrer">'+esc(label(id))+'</a>').join(''):'';
    }
  }
  const todayKST=()=>scheduleDateKST();
  const venueEvents=()=>scheduledEvents.filter(row=>row.venue===['freebird','ff','petsounds'][owner()]&&isUpcomingEvent(row)).slice().sort((a,b)=>a.date.localeCompare(b.date)||String(a.start||'').localeCompare(String(b.start||''))||a.title.localeCompare(b.title));
  let posterCleanup=null,posterEventId='',scheduleRenderedDate='',scheduleRenderedKey='',dateRefreshTimer=null;
  const clearPoster=()=>{posterCleanup?.();posterCleanup=null;posterEventId='';};
  const currentEvent=()=>venueEvents().find(row=>row.id===scheduleId)||venueEvents()[0];
  const safeURL=value=>typeof value==='string'&&/^https:\/\//.test(value)?value:'';
  function renderSchedule(){
    const panel=dialog.querySelector('.monitor-scheduled');
    const date=todayKST(),list=venueEvents(),key=list.map(row=>row.id).join('|'),item=currentEvent();
    if(!item){clearPoster();scheduleRenderedDate=date;scheduleRenderedKey=key;scheduleId='';importedSchedule=null;panel.innerHTML='<p>'+t('No confirmed events are listed.','\uc608\uc815 \uacf5\uc5f0 \uc815\ubcf4\uac00 \uc5c6\uc2b5\ub2c8\ub2e4.')+'</p>';return;}
    scheduleId=item.id;
    if(importedSchedule&&importedSchedule.selection.event.id!==item.id)importedSchedule=null;
    const ready=importedSchedule?.selection.event.id===item.id,selection=scheduledSelection(item);
    const importButton=panel.querySelector('[data-monitor="importSchedule"]'),startButton=panel.querySelector('[data-monitor="startSchedule"]');
    if(posterEventId===item.id&&scheduleRenderedDate===date&&scheduleRenderedKey===key&&importButton&&startButton){
      importButton.disabled=!selection||ready;
      importButton.textContent=ready?(item.kind==='dj'?t('DJ added','DJ \ub4f1\ub85d \uc644\ub8cc'):t('Lineup added','\ub77c\uc778\uc5c5 \ucd94\uac00 \uc644\ub8cc')):(item.kind==='dj'?t('Add DJ','DJ \ub4f1\ub85d'):t('Add full lineup','\ub77c\uc778\uc5c5 \uc804\uccb4 \ucd94\uac00'));
      startButton.disabled=!ready||!(canLaunch()||canUseLineupDefaults());
      return;
    }
    clearPoster();scheduleRenderedDate=date;scheduleRenderedKey=key;
    const acts=item.acts||[],references=item.videos||[];
    const official=safeURL(item.original||item.source);
    panel.innerHTML='<section class="schedule-dates"><h2>'+t('Upcoming shows','\uc608\uc815 \uacf5\uc5f0')+'</h2>'+list.map(row=>button('scheduleDate',esc(row.date)+' '+esc(row.start||'')+'<small>'+esc(row.title)+'</small>','data-schedule-id="'+esc(row.id)+'" aria-pressed="'+(row.id===item.id)+'"')).join('')+'</section>'+
      '<section class="schedule-poster"><h2>'+esc(item.title)+'</h2><p>'+esc(item.start||'')+' '+esc(item.price||'')+'</p><div class="schedule-poster-image">'+(official?'<a href="'+esc(official)+'" target="_blank" rel="noopener noreferrer"><span>'+t('View the official Instagram poster','\uacf5\uc2dd Instagram \ud3ec\uc2a4\ud130 \ubcf4\uae30')+'</span></a>':'<span>'+t('Official poster unavailable','\uacf5\uc2dd \ud3ec\uc2a4\ud130 \ubbf8\ud655\uc778')+'</span>')+'</div>'+
      (item.captionPreview?'<p class="schedule-caption-preview">'+esc(item.captionPreview)+'</p>':'')+
      (official?'<a href="'+esc(official)+'" target="_blank" rel="noopener noreferrer">'+t('Official source','\uacf5\uc2dd \ucd9c\ucc98')+' '+esc(item.sourceAccount||'Instagram')+'</a>':'')+
      (item.officialNotes?'<p>'+esc(t('See the official event announcement for details.',item.officialNotes))+'</p>':'')+'</section>'+
      '<section class="schedule-lineup"><h2>'+(item.kind==='dj'?'DJ':t('Confirmed lineup','\ud655\uc778\ub41c \ub77c\uc778\uc5c5'))+'</h2><ol>'+acts.map(act=>'<li><small>'+esc((act.date&&act.date!==item.date?act.date+' ':'')+(act.time||''))+'</small><strong>'+esc(act.name)+'</strong>'+(item.kind==='live'&&!act.videoId?' <em>'+t('Video pending verification','\uc601\uc0c1 \ud655\uc778 \uc911')+'</em>':'')+'</li>').join('')+'</ol>'+
      (item.kind==='dj'&&item.theme?'<p>'+esc(item.theme)+'</p>':'')+
      (item.kind==='dj'?'<h3>'+t('DJ YouTube videos (not the performance itself)','DJ YouTube \uc601\uc0c1 (\uc2e4\uc81c \uacf5\uc5f0\uacfc \ubcc4\ub3c4)')+'</h3><ol>'+(references.length?references.map(ref=>'<li>'+esc(ref.name)+' <small>'+esc(ref.title||'')+'</small></li>').join(''):'<li>'+t('YouTube videos pending verification','YouTube \uc601\uc0c1 \ud655\uc778 \uc911')+'</li>')+'</ol>':'')+
      (item.selectionNote?'<p>'+esc(t(item.selectionNote,'\uacf5\uc5f0 \uacf5\uc9c0\uc5d0 \uac1c\ubcc4 \uc544\ud2f0\uc2a4\ud2b8\uba85\uc774 \uc5c6\uc5b4 \uc7a5\ub974\uc640 \uc2dc\ub300\ub97c \uae30\uc900\uc73c\ub85c \uc120\uc815\ud55c YouTube \uc601\uc0c1\uc785\ub2c8\ub2e4. \uc2e4\uc81c \uc120\uace1 \ubaa9\ub85d\uc774 \uc544\ub2d9\ub2c8\ub2e4.'))+'</p>':'')+(item.orderUnconfirmed?'<p>'+t('Actual performance order not confirmed.','\uc2e4\uc81c \uacf5\uc5f0 \uc21c\uc11c \ubbf8\ud655\uc778')+'</p>':'')+(item.lineupPartial?'<p>'+t('Lineup information is incomplete.','\ub77c\uc778\uc5c5 \uc77c\ubd80\ub9cc \ud655\uc778\ub428')+'</p>':'')+
      button('importSchedule',ready?(item.kind==='dj'?t('DJ added','DJ \ub4f1\ub85d \uc644\ub8cc'):t('Lineup added','\ub77c\uc778\uc5c5 \ucd94\uac00 \uc644\ub8cc')):(item.kind==='dj'?t('Add DJ','DJ \ub4f1\ub85d'):t('Add full lineup','\ub77c\uc778\uc5c5 \uc804\uccb4 \ucd94\uac00')),(!selection||ready?'disabled':''))+
      button('startSchedule',t('Start show','\uacf5\uc5f0 \uc2dc\uc791'),(!ready||!(canLaunch()||canUseLineupDefaults())?'disabled':''))+'</section>';
    posterEventId=item.id;
    posterCleanup=mountInstagramPoster(panel.querySelector('.schedule-poster-image'),item,t);
  }
  function draw(){
    clearPoster();
    const [,en,ko,art,face,enLine,koLine]=owners[owner()]||owners[2];
    dialog.dataset.owner=art;
    const birthdayAnimation=art==='jaiden'&&!birthdayShown;
    if(art==='jaiden')birthdayShown=true;
    const details=info();
    dialog.setAttribute('aria-label',t('Planning room','\uae30\ud68d\uc2e4'));
    dialog.innerHTML='<nav class="monitor-room-tabs" aria-label="'+t('Planning sections','\uae30\ud68d\uc2e4 \uba54\ub274')+'">'+
      '<div class="monitor-room-nav">'+button('tab',t("Today's lineup",'\uc624\ub298\uc758 \ub77c\uc778\uc5c5'),'data-room-tab="lineup"')+button('tab',t('Upcoming shows','\uc608\uc815 \uacf5\uc5f0'),'data-room-tab="scheduled"')+(hidePreparation()?'':button('tab',t('Show prep','\uacf5\uc5f0 \uc900\ube44'),'data-room-tab="booking"'))+'<button type="button" data-action="ui:staff">'+t('Staff','\uc9c1\uc6d0')+'</button><button type="button" data-action="ui:upgrades">'+t('Facilities','\uc2dc\uc124')+'</button></div>'+
      '<div class="monitor-header-actions"><strong class="monitor-day" data-monitor-day></strong><strong class="monitor-count"></strong><button type="button" data-action="ui:language">'+t('Korean','ENGLISH')+'</button><button type="button" data-action="lobby">'+t('Save / Lobby','\uc800\uc7a5 / \ub85c\ube44')+'</button></div></nav>'+
      '<div class="monitor-scene monitor-pane" data-monitor-pane="lineup"><section class="monitor-illustration">'+planningRoomArtwork(art,asset,t(en,ko)+' '+t('booking office','\uae30\ud68d\uc2e4'),birthdayAnimation)+'<div class="monitor-speech"><img src="'+esc(asset(face))+'" alt=""><div><strong>'+esc(t(en,ko))+'</strong><p>'+esc(t(enLine,koLine))+'</p></div></div></section>'+
      '<section class="monitor-terminal"><div class="monitor-bezel">MONITOR 01 / LIVE CUE</div><div class="monitor-search"><input data-monitor-query type="search" maxlength="70" placeholder="'+t('Name, initials or genre','\ud55c\uae00\u00b7\uc601\ubb38\u00b7\uc22b\uc790 / \ud300\uba85\u00b7\ucd08\uc131\u00b7\uc7a5\ub974')+'" aria-label="'+t('Search band name, initials or genre','\ud300\uba85\u00b7\ucd08\uc131\u00b7\uc7a5\ub974 \uac80\uc0c9')+'">'+button('clear',t('Clear','\uc9c0\uc6b0\uae30'))+button('tab',t('Upcoming','\uc608\uc815 \uacf5\uc5f0'),'data-room-tab="scheduled"')+'</div>'+
      '<div class="monitor-genres" role="group" aria-label="'+t('Genres','\uc7a5\ub974')+'">'+button('genre',genreName('all',t),'data-genre="all"')+
      '<select data-genre-detail aria-label="'+t('Detailed genre','\uc138\ubd80 \uc7a5\ub974')+'"><option value="">'+t('More genres','\uc138\ubd80 \uc7a5\ub974')+'</option>'+
      genres.filter(([id])=>id!=='all').slice().sort((a,b)=>t(a[1],a[2]).localeCompare(t(b[1],b[2]),t('en','ko'))).map(([id,en,ko])=>'<option value="'+id+'">'+esc(t(en,ko))+'</option>').join('')+'</select>'+
      quickGenres.slice(1).map(id=>button('genre',genreName(id,t),'data-genre="'+id+'"')).join('')+'</div>'+
      '<p class="monitor-directory" role="status"></p><div class="monitor-results" aria-label="'+t('Available bands','\uc120\ud0dd \uac00\ub2a5\ud55c \ubc34\ub4dc')+'"></div>'+
      '<nav class="monitor-pagination" aria-label="'+t('Artist directory pages','\uc544\ud2f0\uc2a4\ud2b8 \ubaa9\ub85d \ud398\uc774\uc9c0')+'">'+button('prevPage',t('Previous','\uc774\uc804'),'data-page-control')+'<span class="monitor-page-number" data-page-control aria-live="polite"></span>'+button('nextPage',t('Next','\ub2e4\uc74c'),'data-page-control')+button('retrySearch',t('Retry','\ub2e4\uc2dc \ubd88\ub7ec\uc624\uae30'),'hidden')+'</nav><div class="monitor-cue" tabindex="-1"><h3>'+t('Set order','\uacf5\uc5f0 \uc21c\uc11c')+'</h3><ol class="monitor-slots"></ol></div></section></div>'+
      '<div class="monitor-pane monitor-scheduled" data-monitor-pane="scheduled" hidden></div><div class="monitor-pane monitor-booking" data-monitor-pane="booking" hidden></div><div class="monitor-pane monitor-manage" data-monitor-pane="manage" hidden></div>'+
      '<footer data-monitor-footer><p class="showcase-note" data-showcase-status role="status"></p>'+'<button type="button" data-monitor="tab" data-room-tab="booking" data-monitor-prep>'+t('Show prep','\uacf5\uc5f0 \uc900\ube44')+'</button><a data-showcase-youtube target="_blank" rel="noopener noreferrer" hidden></a><button type="button" data-showcase-launch>'+t('Start show','\uacf5\uc5f0 \uc2dc\uc791')+'</button></footer>'+
      '<details class="monitor-video-fallback" hidden><summary>'+t('Links by act','\ud300\ubcc4 YouTube \ub9c1\ud06c')+'</summary><div class="showcase-links"></div></details><p class="monitor-disclaimer">'+(mobile?t('Tap Play in YouTube if needed. A floating player depends on your device and YouTube settings.','\ud544\uc694\ud558\uba74 YouTube\uc5d0\uc11c \uc7ac\uc0dd\uc744 \ub204\ub974\uc138\uc694. \uc791\uc740 \ucc3d\uc740 \uae30\uae30\uc640 YouTube \uc124\uc815\uc5d0 \ub530\ub77c\uc694.')+' ':'')+t('Stage animations are fictional and do not sync to YouTube.','\uac00\uc0c1 \ubb34\ub300 \uc560\ub2c8\uba54\uc774\uc158\uc740 YouTube\uc640 \uc790\ub3d9 \ub3d9\uae30\ud654\ub418\uc9c0 \uc54a\uc544\uc694.')+'</p>';
    dialog.querySelector('[data-monitor-query]').value=query;
    result();lower();
    locale=t('en','ko');ownerAt=owner();bookingSignature=operationSignature='';lastPanel=null;
    update(details);
  }
  function update(details=info()){
    if(dialog.hidden)return;
    if(locale!==t('en','ko')||ownerAt!==owner()){draw();return;}
    const day=dialog.querySelector('[data-monitor-day]'),caption=t('Day ','')+details.day+t('','\uc77c\ucc28')+' / '+details.cash;
    if(day.textContent!==caption)day.textContent=caption;
    const panel=details.operation?'manage':tab==='scheduled'?'scheduled':hidePreparation()?'lineup':tab;
    for(const section of dialog.querySelectorAll('[data-monitor-pane]'))section.hidden=section.dataset.monitorPane!==panel;
    for(const trigger of dialog.querySelectorAll('[data-room-tab]'))trigger.setAttribute('aria-pressed',String(trigger.dataset.roomTab===panel));
    dialog.querySelector('[data-monitor-footer]').hidden=panel!=='lineup';
    dialog.querySelector('.monitor-disclaimer').hidden=panel!=='lineup';
    const fallback=dialog.querySelector('.monitor-video-fallback');
    fallback.hidden=panel!=='lineup'||!prepared||order().length<2;
    if(panel!=='scheduled'&&posterEventId)clearPoster();
    if(panel==='scheduled'){if(lastPanel!==panel||lastReady!==details.ready||scheduleRenderedDate!==todayKST()||scheduleRenderedKey!==venueEvents().map(row=>row.id).join('|'))renderSchedule();}
    else if(panel==='booking'){
      const markup=booking(),signature=markup+'|'+details.ready;
      if(bookingSignature!==signature){
        const content=dialog.querySelector('.monitor-booking');
        const focus=content.contains(document.activeElement)?document.activeElement:null;
        const oldAction=focus?.dataset.action,oldPayload=focus?.dataset.payload;
        content.innerHTML=markup+'<footer><button type="button" data-monitor="tab" data-room-tab="lineup">'+t('Back to lineup','\ub77c\uc778\uc5c5\uc73c\ub85c')+'</button></footer>';
        [...content.querySelectorAll('[data-action]')].find(node=>node.dataset.action===oldAction&&node.dataset.payload===oldPayload)?.focus({preventScroll:true});
        bookingSignature=signature;
      }
    }else if(panel==='manage'){
      const markup=details.operation;
      if(operationSignature!==markup){
        const content=dialog.querySelector('.monitor-manage');
        const scroll=content.querySelector('.operations-list')?.scrollTop||0;
        content.innerHTML=markup;const list=content.querySelector('.operations-list');if(list)list.scrollTop=scroll;
        operationSignature=markup;
      }
    }else if(details.ready!==lastReady||lastPanel!==panel){
      lower();
    }
    lastReady=details.ready;lastPanel=panel;
  }
  function changed(){
    revision++;showSearchLinks=false;
    const lineup=order();
    prepared=normalizeShowcaseSelection(lineup,{manual:true,
      names:Object.fromEntries(lineup.map(id=>[id,label(id)])),
      models:Object.fromEntries(lineup.map(id=>[id,picked.get(id)?.showcaseKey||id]))});
    result();lower();
  }
  dialog.addEventListener('change',event=>{
    if(!event.target.matches('[data-genre-detail]'))return;
    genre=event.target.value||'all';pageIndex=0;
    if(genreFor(query)){query='';dialog.querySelector('[data-monitor-query]').value='';}
    queueSearch();
  });
  dialog.addEventListener('input',event=>{if(event.target.matches('[data-monitor-query]')){query=event.target.value;pageIndex=0;queueSearch();}});
  dialog.addEventListener('click',event=>{
    const link=event.target.closest('[data-showcase-youtube],[data-showcase-youtube-act]');
    if(link){
      if(link.hidden||!link.hasAttribute('href')||!prepared){event.preventDefault();return;}
      if(event.defaultPrevented)return;
      externalAudio=true;
      if(link.hasAttribute('data-showcase-youtube')){
        showSearchLinks=true;
        const details=dialog.querySelector('.monitor-video-fallback');
        if(!details.hidden)details.open=true;
      }
      return;
    }
    if(event.target.closest('[data-showcase-launch]')){
      const lineup=order(),start=startState();
      if(!start.allowed)return;
      const links=videoLinks(lineup);
      const selection=links?.playlist?normalizeShowcaseSelection(lineup,{...start.selection,manual:false,videos:links.videos}):null;
      launch(lineup,selection||start.selection,start.defaults);
      return;
    }
    const b=event.target.closest('[data-monitor]');
    if(!b)return;
    const act=b.dataset.monitor,id=b.dataset.showcaseBand,i=Number(b.dataset.pos);
    const lineupEdit=act==='toggle'||act==='remove'||act==='up'||act==='down';
    if(lineupEdit&&document.activeElement?.matches('[data-monitor-query]'))document.activeElement.blur();
    let selector='',fallback='';
    if(act==='tab'){
      tab=b.dataset.roomTab==='scheduled'?'scheduled':b.dataset.roomTab==='booking'&&!hidePreparation()?'booking':'lineup';
      const close=info().operation?dialog.querySelector('.monitor-manage .operations-close'):null;if(close)close.click();
      update();return;
    }else if(act==='scheduleDate'){
      scheduleId=b.dataset.scheduleId;importedSchedule=null;renderSchedule();return;
    }else if(act==='importSchedule'){
      importedSchedule=scheduledSelection(currentEvent());renderSchedule();return;
    }else if(act==='startSchedule'){
      if(!importedSchedule||importedSchedule.selection.event.id!==currentEvent()?.id||!isUpcomingEvent(currentEvent())||!(canLaunch()||canUseLineupDefaults())){importedSchedule=null;renderSchedule();return;}
      launch(importedSchedule.lineup,importedSchedule.selection,!canLaunch());return;
    }else if(act==='toggle'){
      const j=selected.indexOf(id);
      if(j>=0){selected.splice(j,1);picked.delete(id);}else if(selected.length<SHOWCASE_LIMIT){const entry=remote.find(r=>r.id===id);if(entry)picked.set(id,entry);if(entry||showcaseBand(id))selected.push(id);}
      changed();selector='[data-showcase-band="'+id+'"]';
    }else if(act==='prevPage'||act==='nextPage'||act==='retrySearch'){
      if(act==='prevPage'&&pageIndex>0)pageIndex--;
      if(act==='nextPage'&&canBrowseNext()){
        pageIndex++;
      }
      queueSearch();return;
    }else if(act==='genre'||act==='clear'){
      pageIndex=0;
      if(act==='clear'||genreFor(query))query='';
      if(act==='genre')genre=b.dataset.genre;
      const input=dialog.querySelector('[data-monitor-query]');input.value=query;queueSearch();
      if(act==='clear')input.focus();
    }else if(act==='remove'){
      if(!selected[i])return;
      const removed=selected.splice(i,1)[0];
      picked.delete(removed);changed();
      selector=selected.length?'[data-monitor="remove"][data-pos="'+Math.min(i,selected.length-1)+'"]':'[data-showcase-band="'+removed+'"]';
      fallback='.monitor-cue';
    }else if(act==='up'||act==='down'){
      const j=i+(act==='up'?-1:1);
      if(selected[i]&&selected[j])[selected[i],selected[j]]=[selected[j],selected[i]];
      changed();selector='[data-monitor="'+act+'"][data-pos="'+j+'"]:not([disabled])';
      fallback='[data-monitor="remove"][data-pos="'+j+'"]';
    }
    if(selector&&event.detail===0)(dialog.querySelector(selector)||(fallback?dialog.querySelector(fallback):null))?.focus({preventScroll:true});
  });
  return {
    open(){
      if(!dialog.hidden){update();return;}
      dialog.hidden=false;draw();queueSearch();
      clearInterval(dateRefreshTimer);dateRefreshTimer=setInterval(()=>{if(!dialog.hidden&&tab==='scheduled'&&(scheduleRenderedDate!==todayKST()||scheduleRenderedKey!==venueEvents().map(row=>row.id).join('|')))update();},10000);
      if(order().length&&!prepared)changed();
    },
    close(){birthdayShown=false;clearPoster();clearInterval(dateRefreshTimer);dateRefreshTimer=null;dialog.hidden=true;stopSearch();},
    update,
    setInert(value){dialog.inert=value;},
    reset(){clearPoster();scheduleRenderedDate='';scheduleRenderedKey='';revision++;stopSearch();picked.clear();remote=[];searchState='';pageIndex=0;selected=[];query='';genre='all';tab='lineup';scheduleId='';importedSchedule=null;externalAudio=false;prepared=null;showSearchLinks=false;lastReady=null;},
    get active(){return !dialog.hidden;},
    get externalAudio(){return externalAudio;}
  };
}
