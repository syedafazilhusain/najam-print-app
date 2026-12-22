import numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io import wavfile
SR=48000;END=31.6;N=int(END*SR);rng=np.random.default_rng(4)
mix=np.zeros((N,2));mus=np.zeros((N,2));wet=np.zeros((N,2))
db=lambda d:10**(d/20)
def put(x,t,g=-12,pan=0,b=None,rev=0):
    b=mix if b is None else b;i=int(t*SR);x=x[:max(0,N-i)]*db(g);l=np.cos((pan+1)*np.pi/4)*1.4;r=np.sin((pan+1)*np.pi/4)*1.4
    b[i:i+len(x),0]+=x*l;b[i:i+len(x),1]+=x*r
    if rev:wet[i:i+len(x),0]+=x*l*rev;wet[i:i+len(x),1]+=x*r*rev
T=lambda d:np.arange(int(d*SR))/SR
def bp(x,a,b,o=2):return sosfilt(butter(o,[a,min(b,SR*.49)],'bandpass',fs=SR,output='sos'),x)
def lp(x,f,o=2):return sosfilt(butter(o,f,'lowpass',fs=SR,output='sos'),x)
def hp(x,f,o=2):return sosfilt(butter(o,f,'highpass',fs=SR,output='sos'),x)
nz=lambda d:rng.standard_normal(int(d*SR))
def env(d,a=.01,r=.08):t=T(d);return np.minimum(1,t/a)*np.minimum(1,np.maximum(0,(d-t)/r))
FM={'a':(850,1300,2700),'o':(520,900,2500),'u':(350,750,2400),'i':(320,2300,3000),'e':(520,1850,2600),'m':(260,1000,2200)}
def voice(ps,vs,d,breath=.04,vib=5.5,vd=.012): # ps pitch points, vs vowels gliding
    t=T(d);u=t/d;f=np.interp(u,np.linspace(0,1,len(ps)),ps)*(1+vd*np.sin(2*np.pi*vib*t));ph=np.cumsum(f)/SR
    src=2*(ph%1)-1;src=lp(src,5200)+breath*nz(d)[:len(t)]
    out=np.zeros(len(t));w=np.linspace(0,1,len(vs)) if len(vs)>1 else [0]
    for i,v in enumerate(vs):
        k=np.clip(1-np.abs(u-w[i])*(len(vs)-1),0,1) if len(vs)>1 else 1
        s=sum(bp(src,q*.9,q*1.1,1)*g for q,g in zip(FM[v],(1,.62,.28)));out+=s*k*(.35 if v=='m' else 1)
    out*=env(d,.025,min(.12,d*.4));return out/np.max(np.abs(out)+1e-9)
def pop(f=520,d=.09):t=T(d);return np.sin(2*np.pi*np.cumsum(f*(1+1.6*t/d))/SR)*np.exp(-t*34)
def slide(a,b,d,v=.02):t=T(d);f=a*(b/a)**(t/d)*(1+v*np.sin(2*np.pi*7*t));p=2*np.pi*np.cumsum(f)/SR;return (np.sin(p)+.12*np.sin(2*p)+.03*nz(d)[:len(t)])*env(d,.03,.06)
def thud(f=95,d=.3):t=T(d);return np.sin(2*np.pi*np.cumsum(f*(.45+.55*np.exp(-t*22)))/SR)*np.exp(-t*13)+.35*lp(nz(d),900)*np.exp(-t*45)
def whoosh(d=.4,a=400,b=3200):
    n=nz(d);t=T(d);o=np.zeros(len(t));K=8
    for i in range(K):o+=bp(n,a*(b/a)**(i/K),a*(b/a)**((i+1.3)/K))*np.exp(-((t/d-(i+.5)/K)/.17)**2)
    return o*env(d,.05,.12)
def bell(f,d=.9,k=5):t=T(d);return sum(np.sin(2*np.pi*f*m*t)*g*np.exp(-t*k*q) for m,g,q in((1,1,1),(2.0,.45,1.6),(3.01,.22,2.4),(5.4,.08,4)))
def tap():t=T(.05);return bp(nz(.05),1400,5200)*np.exp(-t*130)+.6*np.sin(2*np.pi*900*t)*np.exp(-t*120)
def step():return lp(nz(.09),1300)*np.exp(-T(.09)*55)*1.4+.7*thud(150,.09)
def flut(d):t=T(d);return bp(nz(d),700,5200)*(.35+.65*np.abs(np.sin(2*np.pi*13*t))**2)*env(d,.03,.1)
# --- effects
for k in range(3):
    t0=.45+k*2.99/1; 
    if t0<3.4:put(bp(nz(1.1),180,900)*env(1.1,.4,.4)*(1+.8*np.sin(2*np.pi*27*T(1.1))),t0,-15-k*5,-.2);put(voice([105,85],'um',.9,.25),t0+1.05,-17-k*5,-.2)
for i in range(6):put(step(),1.35+i*.571/2,-13,.2)
put(voice([210,330,300,190],'aoau',.95,.12),2.15,-11,0)
put(slide(420,950,.32),3.72,-20);put(voice([300,340],'mm',.22),3.95,-13)
put(voice([420,610],'ae',.26,.1),4.26,-8,0,None,.2);put(voice([330,300,190],'oou',.62,.18),4.78,-9)
for i in range(16):put(bell([2100,1650][i%2],.06,60),5.42+i*.147,-19)
for i,t in enumerate((5.76,6.36,7.01)):put(pop(380+i*110,.12),t,-7);put(flut(.18),t,-20)
put(slide(1500,420,.6),7.42,-17,.4);put(bell(700,.25,20),8.05,-16,.4);put(voice([620,760],'mi',.2),8.22,-15,.5);put(voice([260,250,170],'mou',.55,.2),8.62,-10)
s=bp(nz(.42),900,4200)*env(.42,.2,.05)*(1+.7*np.sin(2*np.pi*38*T(.42)));put(s,9.72,-15);put(voice([300,380,310],'aaa',.5,.12),10.35,-10)
for t in(10.95,11.3,11.65):put(tap(),t,-13,.3)
put(voice([330,420,520],'uai',.35),11.65,-9,.1)
put(whoosh(.4),12.25,-14);put(tap(),13.1,-5);put(pop(700),13.13,-13);put(whoosh(.22,900,5000),13.24,-20)
for i in range(10):put(bell(1200*2**(i/12),.07,45),13.55+i*.052,-17)
put(tap(),14.45,-5);put(pop(700),14.48,-13)
for i,f in enumerate((784,1047,1319,1568)):put(bell(f,1.0,5),14.9+i*.07,-13,0,None,.3)
put(voice([420,560,700],'iae',.36),15.25,-12)
for i in range(9):put(step(),16.35+i*.374,-11,.1*(-1)**i)
for i,(t,f) in enumerate(((16.75,300),(17.5,400),(18.25,330),(18.95,470))):put(voice([f,f*1.45],['ae','ou','ae','oi'][i],.24,.12),t,-13,[.4,.5,.5,.5][i])
for i in range(2):put(step(),19.85+i*.35,-11)
t=T(.68);put((bp(nz(.68),300,2600)*.5+.3*np.sign(np.sin(2*np.pi*88*t)))*(.6+.4*np.sign(np.sin(2*np.pi*9*t)))*env(.68,.04,.06),20.0,-16,-.4);put(bell(1760,.3,14),20.68,-17,-.4)
put(flut(.2),20.88,-14);put(whoosh(.25),20.88,-19)
for i,f in enumerate((659,880,1109,1319)):put(bell(f,.9,5),21.05+i*.06,-14,0,None,.3)
put(voice([400,520,660,600],'aiaa',.5),21.1,-8)
# shock, beard, faint
put(voice([350,720],'ie',.3,.5),22.36,-8,0,None,.35);put(slide(1300,260,.44),22.86,-14);put(thud(120,.2),23.3,-8);put(flut(.15),23.3,-17)
put(voice([520,500,300,180],'eaou',.85,.12),23.5,-10,0,None,.2);put(slide(900,190,.72),23.55,-20);put(flut(.75),23.52,-15);put(thud(75,.5),24.28,-2,0,None,.25);put(flut(.3),24.3,-14)
for i in range(3):put(slide(1300,1700,.06),24.5+i*.13,-22)
put(whoosh(.5),25.02,-12);put(voice([380,560,760],'uii',.45),25.1,-9);put(thud(100,.25),25.64,-6);put(pop(500),25.6,-14)
put(whoosh(.18,1200,6000),26.12,-14);put(thud(62,.6),26.24,-2,0,None,.2);put(bell(2093,1.2,4),26.25,-13,0,None,.3);put(bell(2637,1.2,4),26.33,-13,0,None,.3)
put(pop(420,.12),27.33,-8);put(voice([420,520,640,560],'aiao',.5),27.5,-11);put(voice([560,700],'ii',.2),29.7,-12);put(voice([600,820],'ii',.25),29.95,-11)
# --- music
def mar(f,d=.45):t=T(d);return (np.sin(2*np.pi*f*t)+.35*np.sin(2*np.pi*4*f*t)*np.exp(-t*30))*np.exp(-t*8)*np.minimum(1,t/.002)
def bass(f,d=.32):t=T(d);return lp(2*((f*t)%1)-1,520)*np.exp(-t*7)*np.minimum(1,t/.004)*1.3+.6*np.sin(2*np.pi*f*t)*np.exp(-t*6)
def pizz(f,d=.25):t=T(d);return lp(2*((f*t)%1)-1,1900)*np.exp(-t*17)
def clap():return bp(nz(.14),900,3800)*np.exp(-T(.14)*32)
def shk():return hp(nz(.05),6000)*np.exp(-T(.05)*75)
def kick():return thud(110,.22)
hz=lambda n:440*2**((n-69)/12)
q=60/96 # sneaky
seq=[45,None,52,None,45,51,52,None,43,None,50,None,43,49,50,None]
t=.05;i=0
while t<8.95:
    n=seq[i%16]
    if n:put(bass(hz(n)),t,-15,0,mus)
    if i%4==2:put(pizz(hz([69,72,76,75][i//4%4])),t,-22,.3,mus)
    if i%8==7:put(pizz(hz(80)),t,-25,-.3,mus)
    if i%2:put(shk(),t,-31,.2,mus)
    t+=q/2;i+=1
b=60/120
CH=[(48,(64,67,72)),(45,(64,69,72)),(41,(65,69,72)),(43,(62,67,71))]
ME=[76,None,79,76,72,None,74,76, 76,None,72,None,69,72,74,None, 77,None,81,79,77,None,76,74, 74,76,74,71,67,None,71,None]
def groove(a,z,o=0,g=0):
    t=a;i=0
    while t<z-.05:
        c=CH[(i//8)%4];k=i%8
        if k in(0,3,6):put(bass(hz(c[0]-(12 if c[0]>47 else 0)+(7 if k==6 else 0))),t,-13+g,0,mus)
        if k in(0,4):put(kick(),t,-13+g,0,mus)
        if k in(2,6):put(clap(),t,-19+g,.1,mus)
        put(shk(),t,-29+g+(k%2)*3,-.25,mus)
        if k in(2,5,7):
            for n in c[1]:put(pizz(hz(n),.2),t,-26+g,.25,mus)
        m=ME[i%32]
        if m:put(mar(hz(m+o)),t,-19+g,-.15,mus)
        t+=b/2;i+=1
groove(9.1,22.3);groove(25.0,30.55,0,1)
for n in(48,60,64,67,72,76):put(mar(hz(n),1.0)+.4*bell(hz(n),1.0,4)[:len(T(1.0))],30.55,-19,0,mus)
put(kick(),30.55,-11,0,mus)
# tape stop at the shock
i0,i1=int(22.1*SR),int(22.42*SR);u=np.linspace(0,1,i1-i0);src=i0+(u-u*u/2)*(i1-i0);keep=mus.copy()
for c in(0,1):mus[i0:i1,c]=np.interp(src,np.arange(N),keep[:,c])*(1-u)**.5
mus[i1:int(24.99*SR)]=0
ir=nz(.7)*np.exp(-T(.7)*7);ir/=np.sqrt((ir**2).sum());w=np.stack([fftconvolve(wet[:,c],np.roll(ir,c*311))[:N] for c in(0,1)],1)
e=np.abs(mix).max(1);e=lp(np.convolve(e,np.ones(2400)/2400,'same'),6);duck=1-np.clip(e*2.2,0,.45)
o=mix+w*.5+mus*duck[:,None]*1.15;o=np.tanh(o*1.5)/1.2;f=int(.35*SR);o[-f:]*=np.linspace(1,0,f)[:,None]
o/=np.abs(o).max()/.9;wavfile.write('mix.wav',SR,(o*32767).astype(np.int16));print('ok',np.sqrt((o**2).mean()))
