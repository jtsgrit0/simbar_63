import {catalog} from './catalog.js';
import {Encore} from './desk-encore.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const action=(id,label,payload={},disabled=false,pressed=null)=>'<button type="button" data-action="'+id+'" data-payload="'+esc(JSON.stringify(payload))+'" '+(disabled?'disabled ':'')+(pressed===null?'':'aria-pressed="'+pressed+'"')+'>'+esc(label)+'</button>';
const row=(title,controls,note='')=>'<section class="monitor-booking-row"><h3>'+esc(title)+'</h3>'+(note?'<p>'+esc(note)+'</p>':'')+'<div class="monitor-booking-controls">'+controls+'</div></section>';
export function monitorBooking({g,t,name}){
  const p=g.journey.booking,m=g.metrics(),won=t('KRW ','\u20a9');
  if(!p)return '';
  const cost=value=>won+Math.round((+value||0)*1000).toLocaleString('ko-KR');
  const select=(id,payload,label,pressed,disabled=false)=>action(id,label,payload,disabled,pressed);
  const campaign=m.deskVersion===2;
  const available=show=>m.campaignOptions?.some(option=>(option.show||option).id===show&&!option.locked);
  const shows=()=>row(t('Scheduled booking','\uae30\ubcf8 \uacf5\uc5f0 \ud3b8\uc131'),(m.campaignOptions||[]).map(option=>{
    const show=option.show||option,lock=option.locked?t(option.reasonEn,option.reasonKo)||t('Locked','\uc7a0\uae40'):'';
    return select('selectShow',{showId:show.id},name(show)+(lock?' / '+lock:''),p.showId===show.id,!!option.locked);
  }).join(''));
  let body='';
  if(m.petSoundsPilot){
    body=row(t('Freewill soundcheck','\ud504\ub9ac\uc70c \uc0ac\uc6b4\ub4dc\uccb4\ud06c'),
      [1050,1080].map(minutes=>select('deskSoundcheck',{minutes},minutes===1050?'17:30':'18:00',p.soundcheckMinutes===minutes)).join(''),
      t('Select one soundcheck time before opening.','\uacf5\uc5f0\uc744 \uc5f4\uae30 \uc804\uc5d0 \uc0ac\uc6b4\ub4dc\uccb4\ud06c \uc2dc\uac04\uc744 \uace0\ub974\uc138\uc694.'));
  }else if(m.petSoundsJulyPilot){
    body=row(t('JulyWantsMore entrance song','\uc904\ub77c\uc774\uc6d0\uce20\ubaa8\uc5b4 \uc785\uc7a5\uace1'),
      select('deskEntranceChoice',{choice:'owner'},t("Jaiden's pick",'\uc81c\uc774\ub4e0 \ucd94\ucc9c'),p.entranceMusicChoice==='owner')+
      select('deskEntranceChoice',{choice:'band'},t("Band's pick",'\ubc34\ub4dc \ucd94\ucc9c'),p.entranceMusicChoice==='band'),
      t('Choose who picks the song for the doors opening.','\ubb38\uc744 \uc5f4 \ub54c \ud2c0 \uace1\uc744 \ub204\uac00 \uace0\ub97c\uc9c0 \uc815\ud558\uc138\uc694.'));
  }else if(m.petSoundsDoublePilot){
    const ready=available('double');
    body=row(t('Double bill: second-set host','\ud569\ub3d9 \uacf5\uc5f0: 2\ubd80 \uc18c\uac1c'),
      ready?select('deskSecondSetIntro',{speaker:'freewill'},t('Freewill','\ud504\ub9ac\uc70c'),p.secondSetIntro==='freewill')+
        select('deskSecondSetIntro',{speaker:'owner'},t('Jaiden','\uc81c\uc774\ub4e0'),p.secondSetIntro==='owner'):
        action('ui:upgrades',t('Sound & Lights Lv.1','\uc74c\ud5a5\u00b7\uc870\uba85 1\ub2e8\uacc4'))+
        (g.state.money<catalog.upgrades[1].cost[0]?action('selectShow',t('Plan a solo show instead','\ub2e8\ub3c5 \uacf5\uc5f0\uc73c\ub85c \uae30\ud68d'),{showId:'freewill'}):''),
      ready?t('Freewill opens; JulyWantsMore takes the second set.','\ud504\ub9ac\uc70c 1\ubd80, \uc904\ub77c\uc774\uc6d0\uce20\ubaa8\uc5b4 2\ubd80 \uacf5\uc5f0\uc785\ub2c8\ub2e4.'):t('Sound & Lights Lv.1 is required. Open Facilities to invest.','\ud569\ub3d9 \uacf5\uc5f0\uc5d0\ub294 \uc74c\ud5a5\u00b7\uc870\uba85 1\ub2e8\uacc4\uac00 \ud544\uc694\ud569\ub2c8\ub2e4. \uc2dc\uc124\uc5d0\uc11c \ud22c\uc790\ud560 \uc218 \uc788\uc5b4\uc694.'));
  }else if(m.petSoundsEncore||m.petSoundsLater){
    const scene=Encore.scene(p),effect=Encore.effect(p),menu=Number.isInteger(effect?.item)?name(g.menuEntry(effect.item)):'';
    body=shows();
    if(scene)body+=row(t(...scene.title),scene.options.map((option,choice)=>select('deskEncoreChoice',{choice},t(...option.label),p.encoreChoice===choice,!available(p.showId))).join(''),menu||t(...scene.jaiden));
  }else{
    const selected=campaign?!!m.show:!!p.freewillSelected,planned=!!(p.deskDoneMask&1),confirmed=!!(p.deskDoneMask&2);
    body=(campaign?shows():row(t('Band booking','\uacf5\uc5f0 \uc12d\uc678'),select('deskSelect',{selected:!selected},t('Freewill','\ud504\ub9ac\uc70c'),selected)));
    if(campaign){
      body+=row(t('Ticket price','\ud2f0\ucf13 \uac00\uaca9'),[0,1,2].map(tier=>select('ticket',{tier},cost(10+tier*5),p.ticketTier===tier,!selected)).join('')+
        action('promote',t('Promote ','\ud64d\ubcf4 ')+cost(60),{},!selected||(p.promotions||0)>=1||g.state.money<60),
        t('Expected audience','\uc608\uc0c1 \uad00\uac1d')+' '+(m.attendance||0)+' / '+(m.venueCapacity||'-')+' | '+t('Net tickets, max','\uc608\uc0c1 \ud2f0\ucf13 \uc21c\ub9e4\ucd9c \ucd5c\ub300')+' '+cost(m.netTicketIncome));
    }
    body+=row(t('Confirm booking','\uacf5\uc5f0 \ud655\uc815'),
      action('deskWork',planned?t('Plan saved','\uae30\ud68d \uc800\uc7a5 \uc644\ub8cc'):t('Save plan','\uacf5\uc5f0 \uae30\ud68d \uc800\uc7a5'),{task:0},!selected||planned)+
      action('deskWork',confirmed?t('Schedule confirmed','\uc77c\uc815 \ud655\uc778 \uc644\ub8cc'):t('Confirm schedule','\uacf5\uc5f0 \uc77c\uc815 \ud655\uc778'),{task:1},!selected||!planned||confirmed));
  }
  return body;
}
