#!/usr/bin/env python3
# SIMBAR procedural action BGM renderer. Requires numpy, scipy and ffmpeg.
# Original synthesis only: no SoundFonts, instrument samples, or external recordings.
import argparse
from functools import lru_cache
from pathlib import Path
import subprocess as sp
import numpy as np
from scipy import signal
S=44100
def sine(t,hz):
 return np.sin(2*np.pi*hz*t)

def white(t,seed,low,high):
 x=np.random.default_rng(seed).standard_normal(len(t))
 return signal.sosfilt(signal.butter(2,[low,high],fs=S,btype='bandpass',output='sos'),x)

def envelope(t,hold,attack,decay,level,release):
 return np.minimum(1,t/attack)*(level+(1-level)*np.exp(-t/decay))*np.exp(-np.maximum(0,t-hold)/release)

@lru_cache(maxsize=480)
def voice(program,pitch,duration):
 f=440*2**((pitch-69)/12)
 hold=duration/S
 tail=.33 if program in [88,89,90,91,97,98,11] else .18
 t=np.arange(duration+round(tail*S))/S
 if program in [26,27,29,30,33,34,36]:
  gain=[1,.56,.35,.23,.16,.12,.086,.060,.048,.037,.031,.027,.021]
  fskew=1+(.0008 if program in [26,27] else .0003)
  y=np.zeros_like(t)
  for n,a in enumerate(gain,1):
   if n*f>15000:break
   y+=a*sine(t,n*f*fskew)*np.exp(-t*n*.49)
  y+=.09*white(t,program*119+pitch,800,5900)*np.exp(-t/.017)
  if program in [29,30]:
   g=2.8 if program==30 else 2.25
   y=(.65*np.tanh(g*y)+.30*np.tanh(g*(y+.15*sine(t,f*1.004))))/1.1
   y=signal.sosfilt(signal.butter(2,[85,5200],fs=S,btype='bandpass',output='sos'),y)
   e=envelope(t,hold,.009,.075,.76,.051)
  elif program in [33,34,36]:
   y=(.72*y+.32*sine(t,f)+.09*sine(t,f*2))
   e=envelope(t,hold,.009,.065,.69,.031)
  else:
   e=envelope(t,hold,.004,.13,.52,.047)
 elif program in [38,39,80,81,84,87]:
  p=2*np.pi*f*t+.10*np.sin(2*np.pi*5.15*t)*np.minimum(1,t/.08)
  y=np.sin(p)
  if program==80:
   for n in [3,5,7,9]:
    if n*f<15000:y+=np.sin(n*p)/n
   y*=.83
  elif program in [38,39]:
   for n in [2,3,4]:
    y+=np.sin(n*p)*(.24 if program==38 else .38)/n**.7
  else:
   for n in range(2,11):
    if n*f<14500:y+=np.sin(n*p)*np.exp(-n*t*.65)*(-1)**n/n
   y=.73*y+.22*sine(t,f*1.006)
  e=envelope(t,hold,.009,.13,.71,.055)
 elif program in [88,89,90,91,97,98]:
  p=2*np.pi*f*t
  y=.54*np.sin(p)+.20*sine(t,f*.995)+.20*sine(t,f*1.005)+.13*np.sin(2*p+.09*np.sin(19*t))
  y+=.17*np.sin(p+.47*np.sin(2*p))*np.exp(-t/.18)
  y*=.82+.18*np.cos(np.pi*2*1.3*t)
  e=envelope(t,hold,.046 if program in [88,89,90,91] else .018,.18,.80,.084)
 elif program in [16,19]:
  y=.66*sine(t,f)+.24*sine(t,2*f)+.20*sine(t,3*f)+.14*sine(t,.5*f)
  y*=.87+.13*np.sin(2*np.pi*5.6*t)
  e=envelope(t,hold,.010,.22,.78,.045)
 elif program in [61,62,65]:
  p=2*np.pi*f*t + .11*np.sin(2*np.pi*5.5*t)*np.minimum(1,t/.12)
  y=.67*np.sin(p)+.32*np.sin(2*p)+.18*np.sin(3*p)+.12*np.sin(4*p)+.10*np.sin(5*p)+.05*np.sin(7*p)
  y+=.055*white(t,program*37+pitch,900,5900)*np.exp(-t/.037)
  e=envelope(t,hold,.028,.11,.71,.059)
 else:
  p=2*np.pi*f*t
  y=.82*np.sin(p+.47*np.sin(2*p)*np.exp(-t/.12))
  y+=.20*sine(t,f*2.008)*np.exp(-t/.12)+.086*sine(t,f*(2.74 if program in [10,11] else 3.003))*np.exp(-t/.07)
  e=envelope(t,hold,.004,.14,.49,.074)
 return np.asarray(y*e,dtype=np.float32)

@lru_cache(maxsize=26)
def percussion(pit):
 if pit==36:
  t=np.arange(round(.30*S))/S
  phase=2*np.pi*(46*t+88*.030*(1-np.exp(-t/.030)))
  x=(np.sin(phase)*.90+white(t,519,190,5200)*.15*np.exp(-t/.013))*np.exp(-t/.092)
 elif pit in [38,40]:
  t=np.arange(round(.26*S))/S
  z=white(t,633+pit,610,9600) if pit==38 else white(t,633+pit,780,6700)
  x=.59*z*np.exp(-t/.056)+(.32*sine(t,179)+.12*sine(t,327))*np.exp(-t/.032)
 elif pit==39:
  t=np.arange(round(.19*S))/S
  x=white(t,611271,870,8100)*(np.exp(-t/.023)+np.exp(-np.maximum(0,t-.014)/.017)*(t>.014)+.68*np.exp(-np.maximum(0,t-.025)/.051)*(t>.025))*.44
 elif pit in [42,46,49,54]:
  duration={42:.095,46:.24,49:.56,54:.17}[pit]
  t=np.arange(round(duration*S))/S
  x=(white(t,197+pit,3900,14200)*.67+sum(sine(t,p) for p in [441,572,763,1171,1381,2117])*.039)*np.exp(-t/(duration*.22))
  x*=.60 if pit==49 else .53
 else:
  t=np.arange(round(.23*S))/S
  f={37:1630,41:87,45:111,47:138}.get(pit,164)
  phase=2*np.pi*(f*t + 44*.041*(1-np.exp(-t/.041)))
  x=(np.sin(phase)+.13*white(t,3299+pit,390,6500)*np.exp(-t/.021))*np.exp(-t/(.025 if pit==37 else .065))*.52
 x*=np.minimum(1,t/.0017)*np.clip((t[-1]-t)/.011,0,1)
 return np.asarray(x,dtype=np.float32)

def produce(seq,programs,n):
 buf=np.zeros((n,2),np.float32)
 playing={}
 pans=[0,0,-.50,.53,.31]
 gains=[.25,.39,.25,.18,.13]
 def place(x,start,vol,pan):
  if start>=n:return
  x=x[:n-start]
  angle=(pan+1)*np.pi/4
  buf[start:start+len(x),0]+=x*(vol*np.cos(angle))
  buf[start:start+len(x),1]+=x*(vol*np.sin(angle))
 for tick,start,ch,p,v in sorted(seq):
  if ch==9:
   if start:
    pan=-.17 if p in [42,54] else .24 if p in [46,49] else 0
    place(percussion(p),tick,.54*(v/106)**1.4,pan)
   continue
  key=(ch,p)
  if start:
   playing.setdefault(key,[]).append((tick,v))
  elif playing.get(key):
   at,v=playing[key].pop(0)
   tone=voice(programs[ch],p,max(1,tick-at))
   level=gains[ch]*(v/96)**1.32
   place(tone,at,level,pans[ch])
   if ch!=1:
    place(tone,at+round(.039*S),level*.105,-pans[ch]-.08)
    place(tone,at+round(.087*S),level*.062,pans[ch]*.7+.11)
 return buf
major=[0,2,4,5,7,9,11]; minor=[0,2,3,5,7,8,10]
# title / bpm / midi tonic / mode / chord degrees / lead degrees / groove / lead, comp, bass programs
raw='''
Train|Railway Shuffle,126,45,m,0154,02423205,shuffle,27,1,33|Pixel Locomotive,141,48,M,0453,04762641,chip,80,81,38|Platform March,118,46,m,0504,05215067,march,61,16,34
Wall|Split the Floor,166,40,m,0564,00154523,thrash,30,29,34|Gravity Drop,139,42,m,0546,07136521,break,81,89,39|Red Room Breakdown,106,38,m,0405,00031506,half,29,30,34
Slam|Concrete Riff,172,43,m,0436,02103650,thrash,30,29,34|Collision Circuit,158,41,m,0534,07521063,break,81,80,38|Low Ceiling,102,37,m,0643,00316510,half,29,87,34
Surf|Over the Rails,147,44,M,0314,46210754,surf,26,27,33|Weightless,111,49,M,5314,24796542,float,98,88,38|Crowd Current,126,43,m,0543,02647352,house,81,91,38
Horns|Hands Up Garage,146,45,M,0340,02444210,rock,29,27,34|Neon Salute,120,48,M,0534,04721530,chip,80,81,38|Balcony Brass,117,46,M,0314,20562421,funk,62,16,33
Headbang|Snapback Riff,151,40,m,0634,05120341,rock,30,29,34|Acid Neck,130,42,m,0554,02370052,house,81,84,39|Heavy Nods,100,38,m,0156,00416024,half,29,97,34
AirGuitar|Spotlight Solo,136,45,M,0534,24579246,solo,30,29,34|Electric Arc,153,46,m,0346,07524862,chip,81,80,38|Amp Glow,115,48,m,0634,24541032,shuffle,27,4,33
Jump|Bounce Again,168,45,M,0453,02471753,rock,30,29,34|Spring Loaded,150,47,M,0314,07152714,chip,80,81,38|Lift Off,132,41,m,0546,02749264,house,81,89,38
Dance|Mirrorball Bass,119,43,m,0346,02754362,disco,27,4,36|Afterglow Step,126,45,m,0514,04576235,house,81,90,38|Strobe Shoes,135,42,m,0634,03170543,funk,29,16,34
Skank|Offbeat Club,151,46,M,0340,04213542,ska,65,27,33|Pocket Dub,98,43,m,0514,04632150,dub,16,27,33|Brass on the Offbeat,172,45,M,0314,20467520,ska,61,29,34
Sing|Voices at the Front,122,44,M,0534,02443421,anthem,26,29,33|Chorus Lights,113,46,M,5314,24654217,float,81,91,38|All Together,102,41,M,0434,02145731,march,19,61,33
Flash|Phones in the Air,96,45,M,5314,02476542,float,11,27,33|Glass Pixels,120,48,M,0453,04792475,chip,10,88,38|Soft Strobe,124,42,m,0543,02642536,house,98,89,38
Encore|One More Song,136,45,M,0534,04765421,anthem,29,27,34|Final Signal,121,48,M,0340,02479670,chip,81,89,38|Last Hands,99,46,M,0314,24567542,march,61,19,33
'''.strip()
rhythms={
 'shuffle':[0,.66,1,1.66,2,2.66,3,3.66],
 'chip':[0,.5,1,1.5,2,2.5,3,3.5],
 'march':[0,.5,1.25,1.5,2,2.5,3,3.5],
 'thrash':[0,.25,.75,1.5,2,2.25,3,3.5],
 'break':[0,.75,1.25,1.75,2,2.75,3.25,3.75],
 'half':[0,.5,1.5,1.75,2,2.75,3.25,3.75],
 'surf':[0,.5,.75,1.5,2,2.5,2.75,3.5],
 'float':[0,.75,1.5,2,2.5,3,3.5,3.75],
 'house':[0,.5,1.25,1.75,2,2.5,3.25,3.75],
 'rock':[0,.5,1.5,1.75,2,2.5,3,3.5],
 'funk':[0,.75,1.5,1.75,2.5,2.75,3.25,3.75],
 'solo':[0,.5,.75,1.5,2.25,2.5,3,3.75],
 'disco':[0,.5,1.5,2,2.5,2.75,3.5,3.75],
 'ska':[0,.5,1.25,1.5,2.5,3,3.25,3.5],
 'dub':[0,.75,1.5,2,2.75,3,3.25,3.75],
 'anthem':[0,.75,1.5,2,2.5,3,3.5,3.75],
}
def compose(row,action,var):
 title,bpm,key,mode,prog,motif,groove,lead,comp,bass=row.split(',')
 bpm,key,lead,comp,bass=map(int,(bpm,key,lead,comp,bass))
 scale=minor if mode=='m' else major
 prog=list(map(int,prog));motif=list(map(int,motif))
 step=60/bpm; seq=[]
 def sem(d):return scale[d%7]+12*(d//7)
 def note(ch,at,dur,pit,vel):
  i=round(at*step*S); j=round((at+dur)*step*S)
  seq.extend(((i,1,ch,pit,vel),(j,0,ch,pit,0)))
 def drum(at,pit,vel):note(9,at,.09,pit,vel)
 dance=groove in ['house','disco']; half=groove in ['half','float','dub','anthem']
 fast=groove in ['thrash','break','chip']; bright=groove in ['surf','ska','shuffle']; guitar=comp in [27,29,30]
 for bar in range(8):
  base=bar*4
  chord=prog[bar%4] if bar<6 else prog[(bar+1)%4]
  if bar==7:chord=0
  root=key+sem(chord)
  bassroot=root-12 if root>=49 else root
  if groove=='half': kicks=[0,1.75,2.5]
  elif dance:kicks=[0,1,2,3]
  elif groove=='march':kicks=[0,2]
  elif groove=='dub':kicks=[.0,1.75,2.5]
  elif groove=='thrash':kicks=[0,.5,1.5,2,2.75,3.25,3.5]
  elif groove=='break':kicks=[0,.75,1.5,2.25,2.75,3.5]
  elif groove=='surf':kicks=[0,.75,2,2.75]
  else:kicks=[0,1.5,2,2.75] if bar%2 else [0,1.75,2.5]
  if action=='Wall' and bar==0:
   kicks=[0,1,2,2.75,3.25,3.5,3.75]
  for i,o in enumerate(kicks):drum(base+o,36,98-i%3*7+(9 if dance else 0))
  for o in ([2] if half else [1,3]):
   drum(base+o,38 if groove not in ['chip','house'] else 40,93)
   if groove in ['house','funk','disco']:drum(base+o+.015,39,60)
  for i in range(8):
   o=i*.5 + (.10 if groove=='shuffle' and i%2 else 0)
   drum(base+o,46 if (dance and i%2) or (bar%2 and i==7) else 42,45+(13 if i%2==0 else 0))
  if bright or groove=='march':
   for i in [0,.5,1.5,2,2.5,3.25]:drum(base+i,54 if bright else 37,52+int(7*i))
  if bar in [0,4]:drum(base,49,72)
  if bar in [3,7]:
   for j,t in enumerate([3,3.25,3.5,3.75]):drum(base+t,[38,47,45,41][j],64+j*8)
  bo=[0,.5,1.5,2,2.75,3.5] if fast or bright else [0,.75,1.5,2.5,3.5] if dance else [0,1,2,3.5] if half else [0,1.5,2,3,3.5]
  bd=[0,0,7,0,12,-2]
  for i,o in enumerate(bo):
   end=bo[i+1] if i+1<len(bo) else 4
   fifth=7 if chord not in [6] else 6
   offset=bd[(i+bar%2)%len(bd)] if i else 0
   if offset==7:offset=fifth
   note(1,base+o,max(.10,(end-o)*.83),bassroot+offset,99-(i%3)*6)
  cr=[root+12, key+12+sem(chord+2),key+12+sem(chord+4)]
  if guitar and groove not in ['ska','dub','surf','float']:cr=[root,root+7,root+12]
  if groove in ['ska','dub','disco','funk']:cop=[(.5,.21),(1.5,.21),(2.5,.21),(3.5,.22)]
  elif dance:cop=[(.5,.38),(1.5,.34),(2.5,.38),(3.5,.31)]
  elif half:cop=[(0,1.38),(2,1.19),(3.5,.37)]
  elif groove=='thrash':cop=[(0,.20),(.5,.20),(1,.32),(1.50,.23),(2,.37),(2.75,.34),(3.5,.32)]
  elif groove=='chip':cop=[(0,.43),(1,.28),(1.5,.38),(2.5,.38),(3.25,.42)]
  else:cop=[(0,.72),(1.25,.42),(2,.64),(3.25,.45)]
  for a,d in cop:
   for i,p in enumerate(cr):
    note(2,base+a+.010*i,d,p,76-(i*5))
    if guitar and (not half or var==0):note(3,base+a+.022+.008*i,d,p,68-(i*5))
  # Each cue has its own melodic theme, with a contrasting middle and return.
  r=rhythms[groove]
  if bar in [2,3]:mm=motif[2:]+motif[:2]
  elif bar in [4,5]:mm=[motif[(7-j)%8]-2+(3 if var==2 else 0) for j in range(8)]
  else:mm=motif
  transpose=0 if bar in [0,1,6,7] else (2 if bar in [2,3] else 0)
  for i,a in enumerate(r):
   if (bar==0 and i in ([1,5] if action!='Wall' else [0,1,2,3])) or (bar in [1,3,5] and i in [2,7]):continue
   if groove in ['anthem','float','half','dub'] and i in [1,4,7]:continue
   d=mm[i]+transpose
   if bar==7 and i>=6:d=0 if i==7 or groove in ['anthem','float','half','dub'] else 4
   dur=min(4-a,(r[i+1]-a if i+1<len(r) else .5)*.88)
   if groove in ['anthem','float'] and i in [0,3,5]:dur=min(4-a,dur+.32)
   pitch=key+24+sem(d)
   while pitch>86:pitch-=12
   if groove in ['half','thrash'] and lead in [29,30]:pitch-=12
   note(0,base+a,dur,pitch,99-(i%4)*5)
   if (bar in [2,3,6,7] and i in [0,3,6] and groove not in ['half','thrash','break']):
    note(4,base+a+.015,dur,key+12+sem(d+2),66)
  if action=='Encore' and bar==7:
   for i,pitch in enumerate(cr):note(4,31.3+.04*i,.58,pitch,76)
 programs=[lead,bass,comp,comp,51 if groove in ['float','house'] else 16]
 buf=produce(seq,programs,round((32*step+.45)*S))
 buf=signal.sosfilt(signal.butter(2,[37,14000],fs=S,btype='bandpass',output='sos'),buf,axis=0)
 gain=.122/(np.sqrt(np.mean(buf**2))+1e-9)
 buf=np.tanh(buf*min(gain,5)*.96)
 buf[-2500:]*=np.linspace(1,0,2500)[:,None]
 return title,bpm,buf,seq

def save(file, audio, title):
 assert np.isfinite(audio).all() and np.max(np.abs(audio))<.999
 b=np.rint(audio*32767).astype('<i2').tobytes()
 sp.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(S),'-ac','2','-i','pipe:0','-codec:a','libmp3lame','-b:a','160k','-metadata','title='+title,str(file)],input=b,check=True)


def main():
 parser=argparse.ArgumentParser()
 parser.add_argument('output',type=Path)
 args=parser.parse_args()
 args.output.mkdir(parents=True,exist_ok=True)
 ids={'AirGuitar':'airguitar'}
 count=0
 for line in raw.splitlines():
  action,*rows=line.split('|')
  id=ids.get(action,action.lower())
  for j,row in enumerate(rows):
   variant='abc'[j]
   title,bpm,arr,seq=compose(row,action,j)
   assert sum(x[1] and x[2]==0 for x in seq)>30 and len(arr)/S>11
   save(args.output/f'{id}-{variant}.mp3',arr,title)
   count+=1
  print(action,flush=True)
 assert count==39

if __name__=='__main__':main()
