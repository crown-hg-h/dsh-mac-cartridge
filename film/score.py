"""Original 120 bpm stereo score for the 40 s cut, generated locally with NumPy."""
import numpy as np, wave
from pathlib import Path
Path('build').mkdir(exist_ok=True)
sr=48000
rng=np.random.default_rng(14723)
tau=2*np.pi
N=40*sr
music=np.zeros((N,2));fx=music.copy()
def sec(d):
    return np.arange(int(sr*d))/sr
def hz(n):return 440*2**((n-69)/12)
def put(t,x,a,pan=0,buf=music):
    i=round(sr*t);m=min(len(x),N-i)
    if m>0:buf[i:i+m]+=x[:m,None]*a*np.array([np.sqrt((1-pan)*.5),np.sqrt((1+pan)*.5)])
def env(t,attack,decay,release):
    return (1-np.exp(-t/attack))*np.exp(-t/decay)*np.minimum(1,(t[-1]-t)/release)
def air(pos,dur,gain,pan=0):
    t=sec(dur);v=t/dur
    x=rng.normal(size=len(t)); vel=0.08+0.92*np.sin(np.pi*v)**2
    x=np.convolve(x,np.hanning(91)/25,mode='same')-np.convolve(x,np.hanning(275)/98,mode='same')
    x+=.026*np.sin(tau*(120*t+430*t*v*.55))
    put(pos,x*vel**3*np.sin(np.pi*v)**2,gain,pan,fx)
def key(pos,n,amp=.25,pan=0,decay=.6,bright=1):
    t=sec(min(3.4,5.5*decay)); w=tau*hz(n)*t
    y=.76*np.sin(w+.38*np.sin(2*w)*np.exp(-30*t))+.24*np.sin(1.0017*w)
    for k,a in [(2.003,.25),(3.011,.13),(4.011,.045),(6.03,.026)]:
        y+=a*bright*np.sin(w*k)*np.exp(-2.7*k*t)
    put(pos,y*env(t,.004,decay,.1),amp,pan)
def pad(pos,notes,dur=2,vol=1):
    t=sec(dur+.9)
    envelope=np.clip(t/.52,0,1)*np.clip((t[-1]-t)/1.1,0,1)
    for j,n in enumerate(notes):
        for side in (-1,1):
            w=tau*hz(n)*t*(1+side*.0019)
            put(pos,(np.sin(w)+.125*np.sin(2*w+.2))*envelope,.034*vol,side*.74)
def bass(pos,n,dur,vol=.3):
    t=sec(dur);w=tau*hz(n)*t
    put(pos,(np.sin(w)+.23*np.sin(2*w)+.055*np.sin(3*w))*env(t,.032,1.02,.13),vol)
def kick(pos,a=.34):
    t=sec(.36); x=np.sin(tau*(52*t+2.08*(1-np.exp(-41*t))))
    put(pos,x*env(t,.001,.089,.05),a,buf=fx)
def tick(pos,a=.1,n=1,pan=0):
    t=sec(.074);x=rng.normal(size=len(t)); y=x-np.roll(x,1)
    y=.27*y+.9*np.sin(tau*t*n*928)+.56*np.sin(tau*t*1460*n)
    put(pos,y*env(t,.0006,.008,.01),a,pan,fx)
def hat(pos,vol=.05):
    t=sec(.085);x=rng.normal(size=len(t))
    put(pos,(x-np.roll(x,1))*env(t,.0005,.012,.018),vol,rng.uniform(-.35,.35),fx)
# Spacious, repeating four-note motif. The opening and final cadence share the same signature.
chords=[(26,[54,57,61,64]),(31,[55,59,62,66]),(35,[54,57,62,66]),(33,[52,57,61,64]),(31,[55,59,62,66]),(35,[54,57,62,66]),(38,[57,61,64,66]),(33,[52,57,61,64]),(31,[55,59,62,66]),(33,[52,57,61,64]),(35,[54,57,62,66]),(31,[55,59,62,66]),(33,[52,57,59,64]),(26,[54,57,61,64])]
chords[13:13]=[(35,[54,57,62,66]),(31,[55,59,62,66]),(38,[57,61,64,66]),(31,[55,59,62,66]),(33,[52,57,59,64])]
for i,(root,ch) in enumerate(chords):
    pos=2*i
    pad(pos,ch,3.3 if i==18 else 2,.78 if i in (0,4,5) else 1)
    bass(pos,root,2.95 if i==18 else 1.53,.24 if i==0 else .305)
    if i in (0,18):continue
    if i not in (4,5,11,12,13):
        kick(pos);kick(pos+1,.255)
        bass(pos+1.5,root+12,.44,.18)
        for b in (0.25,.75,1.25,1.75):hat(pos+b,.035)
        for b in (.5,1.5):tick(pos+b,.075,.36,-.23)
    else:kick(pos,.2)
    order=[1,2,3,2,0,1,2,3] if i%2 else [0,2,3,1,2,3,1,2]
    for j,k in enumerate(order):
        if (i in (4,5,11,12,13) and j%2) or (i==17 and j>=4):continue
        key(pos+j*.25,ch[k]+12,.078 if i not in (4,5,11,12,13) else .047,(-1)**j*.47,.235,.62)
for pos,n in [(0,66),(.5,69),(1,76),(1.875,78),(2,74),(3,71),(3.75,74),(4.5,78),(5.65,76),(6,81),(6.75,76),(7.5,73),(8,71),(9,66),(10.25,69),(11,74),(11.5,78),(12.5,76),(13.25,73),(14,69),(14.75,73),(15.5,76),(16,78),(16.75,74),(17.25,71),(18,73),(18.5,76),(19.25,81),(20,78),(21,74),(21.63,71),(22,74),(22.75,78),(23.25,81),(24,76),(24.5,73),(25,69),(26,66),(26.5,69),(27,74),(27.5,78),(28,74),(29,71),(29.5,74),(30,76),(30.75,78),(31.5,81),(32,78),(33,74),(33.75,71),(34,69),(34.5,71),(35,76),(36,66),(36.5,69),(37,76),(37.5,78),(38,74)]:
    key(pos,n,.147 if pos<36 else .194,rng.uniform(-.2,.2),.59 if pos<36 else .86)
for j,offset in enumerate([.1875,.375,.625,.752,1.126,1.511]):
    m=round(offset*sr);music[m:]+=music[:-m,::-1]*[.093,.115,.086,.054,.041,.031][j]
for pos,d in [(.72,.76),(2.78,.87),(4.18,.68),(6.93,.84),(8.62,.59),(13.92,.82),(16.83,.47),(21.46,.82),(28.45,.8),(31.91,.64),(35.94,1.11)]:
    air(pos-d*.6,d,.269)
for pos in [3.93,6.46,8.06,9.73,11,15.33,16.63,17.96,24.33,29.65,30.37,31.4]:
    tick(pos,.165,.54,-.08);tick(pos+.043,.096,.85,.11)
for start,count,dist in [(10.21,5,.096),(24.43,15,.098)]:
    for k in range(count):tick(start+dist*k,.061,rng.uniform(.54,1.17),.34)
for pos in [1.06,4.08,7.05,11.65,14.08,18.66,21.55,26.05,28.55,33,36.74]:
    key(pos,90,.054,-.31,.41)
    key(pos+.083,93,.041,.46,.52)
    kick(pos,.22)
y=np.tanh((music+fx)*1.31)
y[:1200]*=np.linspace(0,1,1200)[:,None]
y[-sr:]*=np.cos(np.linspace(0,np.pi/2,sr))[:,None]**2
y*=.876/np.max(abs(y))
with wave.open('build/score.wav','wb') as out:
    out.setparams((2,2,sr,N,'NONE',''))
    out.writeframes(np.int16(y*32767).tobytes())
