# Trilha: "Last Energy For The Day" (Loyalty Freak Music, CC0) + efeitos sintetizados aqui.
import subprocess,numpy as np,imageio_ffmpeg,sys
from scipy.signal import butter,sosfilt,sosfiltfilt
FF=imageio_ffmpeg.get_ffmpeg_exe(); SR=48000; T=60/167.995; Z=.025; DUR=26.25; N=int(DUR*SR); R=np.random.default_rng(7)
m=np.frombuffer(subprocess.run([FF,'-v','error','-i','audio/last.mp3','-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).reshape(-1,2).astype(float)
at=lambda b:int(round((Z+b*T)*SR)); S=lambda b:int(round(b*T*SR))
mus=np.zeros((N,2)); X=50; cut=S(X); f=int(.012*SR)
a=m[at(8):at(8)+cut+f]; mus[:len(a)]+=a*np.r_[np.ones(cut-f),np.cos(np.linspace(0,np.pi/2,2*f))][:len(a),None]
c=m[at(336+X)-f:][:N-cut+f].copy(); c[:2*f]*=np.sin(np.linspace(0,np.pi/2,2*f))[:,None]; mus[cut-f:cut-f+len(c)]+=c
mus[:int(.01*SR)]*=np.linspace(0,1,int(.01*SR))[:,None]
lp=lambda x,h:sosfiltfilt(butter(2,h,fs=SR,output='sos'),x,axis=0)
t=np.arange(N)/SR/T
# respiro antes do laranja e som abafado enquanto os dados viram código
muf=np.interp(t,[39.1,39.4,39.97,40.0,50.2,51.2,53.7,54.0],[0,1,1,0,0,1,1,0])[:,None]; mus=mus*(1-muf)+lp(mus,420)*muf*.9
mus*=.62*10**(np.interp(t,[0,7.9,8,57,57.6,57.98,58],[1.5,1.5,0,0,-9,-9,0])/20)[:,None]
fx=np.zeros((N,2))
def put(x,b,g=1,pan=0,peak=0):
    i=S(b)-peak; x=x[max(0,-i):]; i=max(i,0); x=x[:N-i]; fx[i:i+len(x)]+=np.c_[x*np.sqrt((1-pan)/2),x*np.sqrt((1+pan)/2)]*g*1.4
bp=lambda x,l,h:sosfilt(butter(2,[l,h],'band',fs=SR,output='sos'),x); n=lambda d:R.normal(size=int(d*SR)); tt=lambda d:np.arange(int(d*SR))/SR
nm=lambda x:x/np.abs(x).max()
key=lambda:nm(bp(n(.05),1500,6500)*np.exp(-tt(.05)*150)+.5*np.sin(2*np.pi*R.uniform(210,260)*tt(.05))*np.exp(-tt(.05)*90))
def click(): d=tt(.14); return nm(bp(n(.14),900,7000)*np.exp(-d*120)+.9*np.sin(2*np.pi*150*d)*np.exp(-d*38))
def pop(f0): d=tt(.12); return nm(np.sin(2*np.pi*np.cumsum(f0*(1+.9*np.exp(-d*45)))/SR)*np.exp(-d*34))
def whoosh(d,pk=.6,lo=300,hi=5200):
    x=n(d); u=np.linspace(0,1,len(x)); y=np.zeros_like(x); k=8
    e=np.where(u<pk,(u/pk)**2.6,((1-u)/(1-pk))**1.7)
    for j in range(k): fc=lo*(hi/lo)**(j/(k-1)); w=np.exp(-((np.log(fc/lo)/np.log(hi/lo)-e)**2)/.05); y+=bp(x,fc*.75,min(fc*1.35,20000))*w
    return nm(y*e),int(pk*len(x))
def boom(d=.9,f0=46): q=tt(d); return nm(np.sin(2*np.pi*np.cumsum(f0+95*np.exp(-q*26))/SR)*np.exp(-q*4.6)+.25*bp(n(d),80,1800)*np.exp(-q*22))
def sparkle(notes,d=.9):
    q=tt(d+.07*len(notes)); y=np.zeros_like(q)
    for i,h in enumerate(notes): o=int(i*.06*SR); r=q[:len(q)-o]; y[o:]+=(np.sin(2*np.pi*h*r)+.25*np.sin(2*np.pi*h*2.01*r))*np.exp(-r*6.5)
    return nm(y)
def W(b,d,g,pan=0,**k): x,p=whoosh(d,**k); put(x,b,g,pan,p)
C=[523.25,659.26,783.99,1046.5] # dó: a nota mais presente na música
W(.35,.5,.16)
for i in range(4): put(key(),1+i*.45,.30,-.35)
for i in range(5): put(key(),3.1+i*.3,.28,-.05)
put(click(),6,.62,.35); put(sparkle(C[:3]),6.12,.17,.2)
W(8.25,.75,.42); put(boom(),8.05,.5)
for i,p in enumerate((-.6,.6,0,0)): put(pop(180+30*i),8.9+i*.35,.2,p)
W(10.4,.5,.16,-.3)
for i in range(9): put(key(),10.75+i*.15,.10,-.4)
put(pop(330),12,.26,-.3); W(13.6,.5,.14,.3); put(pop(392),14.1,.28,.5)
W(16.4,.7,.34)
for i in range(3): put(pop([262,330,392][i]),18+2*i,.42,(-.1,-.4,-.4)[i])
W(24.1,.6,.42)
for i,g in enumerate((25.6,27,28)):
    for j in range((8,2,4)[i]): put(pop(300*2**([0,2,4,7,9,12,14,16][j]/12)),g+j*.16,.17,.3)
    put(sparkle(C[1:3],.5),g+(8,2,4)[i]*.16+.2,.13,.45)
W(32.1,.6,.42)
for i in range(12): put(pop(220*2**([0,-7,0,2,2,4,4,7,7,7,7,7][i]/12)),32.8+i*.3,.18,-.6+i*.11)
put(boom(.5,60),37,.2,-.5); W(38.5,.6,.24,-.2)
W(39.95,.55,.45); put(boom(1.1),40,.75)
W(44.6,.65,.38)
for i,b in enumerate((45.6,46.6,47.6)): put(click(),b,.42,.4); put(pop([262,330,392][i]),b+.15,.22,.3)
put(sparkle(C),48,.22)
for i in range(26): put(key(),50+i*.115,.10+.05*R.random(),R.uniform(-.7,.7))
W(53,1.1,.46,pk=.8); put(boom(),53.05,.42)
for i in range(11): put(key(),55+i*.25,.24,-.15+i*.03)
put(click(),57.25,.36); W(57.95,.55,.4,pk=.9); put(boom(1.2),58,.8); put(sparkle(C),58.2,.14)
W(63.95,1.1,.34,pk=.93); put(boom(1.6),64,.85); put(sparkle(C+[1318.5],1.3),65.1,.24)
def lvl(x): return 20*np.log10(np.sqrt((x**2).mean())+1e-9)
mix=mus+fx; mix[-int(.25*SR):]*=np.linspace(1,0,int(.25*SR))[:,None]
def save(x,p): subprocess.run([FF,'-y','-v','error','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-c:a','pcm_s24le',p],input=x.astype(np.float32).tobytes(),check=True)
save(mix,'work/bruto.wav'); save(fx,'work/efeitos.wav'); print('musica %.1f dB  efeitos %.1f dB pico %.2f'%(lvl(mus),lvl(fx),abs(fx).max()))
import re
def loud(p): e=subprocess.run([FF,'-hide_banner','-nostats','-i',p,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr; e=e[e.rindex('Summary'):]; return float(re.search(r'I:\s+(-?[\d.]+)',e)[1]),float(re.search(r'Peak:\s+(-?[\d.]+)',e)[1])
g=-14.3-loud('work/bruto.wav')[0]
for _ in range(2):
    subprocess.run([FF,'-y','-v','error','-i','work/bruto.wav','-af',f'volume={g}dB,aresample=192000,alimiter=limit=0.8:attack=3:release=60:level=false,aresample=48000','-c:a','pcm_s24le','work/som.wav'],check=True); l=loud('work/som.wav'); g+=-14.3-l[0]
print('LUFS, pico real',loud('work/som.wav'))
