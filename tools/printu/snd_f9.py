_H=open('/home/claude/printu/snd2.py').read().split('# ---- recorded effects')[0]
exec(_H.replace('31.6','43.0'))
_S=open('/home/claude/printu/snd_f2.py').read();exec(_S[_S.index('def loop('):_S.index('# 1 inside')])
import os
hz=lambda n:440*2**((n-69)/12)
# ---- an old upright piano
PD='/home/claude/piano/package/audio/';NN=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];_pc={}
def raw(n):
    if n not in _pc:
        x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'{PD}{NN[n%12]}{n//12-1}v10.ogg','-ac','1','-ar','48000','-f','f32le','-'],capture_output=True).stdout,np.float32).astype(float);k=np.argmax(np.abs(x)>.02*np.abs(x).max());_pc[n]=x[k:k+int(3*SR)]/np.abs(x).max()
    return _pc[n]
_nc={}
def key(n,d):
    k=(n,round(d,2))
    if k not in _nc:
        b=min((m for m in range(24,100) if NN[m%12] in('C','D#','F#','A')),key=lambda m:abs(m-n));x=raw(b);L=int((d+.12)*SR);y=np.zeros(L)
        for c,g in((-7,.6),(8,.6)):
            z=sp_(x,2**((n-b+c/100)/12))[:L];y[:len(z)]+=z*g
        y=f(y,90)+.5*f(y,1800);r=int(.12*SR);y[-r:]*=np.linspace(1,0,r)**2;_nc[k]=y
    return _nc[k]
def pn(n,t,d=.25,g=-12):
    if n and t<END:put(key(n,d),t+rng.uniform(0,.006),g+rng.uniform(-1,1),(n-62)/60,mus,.12)
def ch(ns,t,d=.2,g=-15):
    for n in ns:pn(n,t,d,g)
CH={'C':(36,43,(60,64,67)),'G':(43,38,(59,62,65)),'F':(41,36,(60,65,69)),'D':(38,45,(60,62,66)),'A':(45,40,(61,64,67)),'Am':(45,40,(60,64,69)),'E':(40,47,(56,62,64)),'Dm':(38,45,(62,65,69))}
TH=[('C',[76,79,84,0,81,79,0,76]),('C',[79,0,76,72,74,76,0,72]),('G',[71,74,79,0,77,74,0,71]),('C',[72,76,79,0,84,0,79,0]),('F',[81,84,89,0,88,84,0,81]),('C',[79,84,88,0,86,84,0,79]),('D',[78,81,86,0,84,81,0,78]),('G',[79,0,83,0,86,83,79,0])]
CHASE=[('Am',[81,80,81,84,83,81,80,81]),('E',[80,83,88,83,80,76,80,83]),('Am',[84,83,84,88,86,84,83,84]),('Dm',[86,84,81,77,86,84,81,77]),('E',[88,86,83,80,88,86,83,80])]
def rag(a,z,b,bars,g=0,k0=0):
    t=a;k=k0
    while t<z-.05:
        c,m=bars[k%len(bars)];l,l2,tr=CH[c]
        for q in range(4):
            u=t+q*b
            if u>z-.05:break
            if q%2==0:n=l if q==0 else l2;pn(n,u,b*.8,-10+g);pn(n+12,u,b*.8,-14+g)
            else:ch(tr,u,b*.45,-17+g)
        for i,n in enumerate(m):
            u=t+i*b/2
            if n and u<z-.05:
                pn(n,u,b*(.95 if m[(i+1)%8]==0 else .45),-9+g+(1.5 if i in(2,4) else 0))
                if i==2:pn(n-12,u,b*.6,-14+g)
        t+=4*b;k+=1
def seq(ns,t,dt,d=.2,g=-10):
    for i,n in enumerate(ns):pn(n,t+i*dt,d,g)
gl=lambda a,z,t,d,g=-14:[pn(n,t+i*d/abs(z-a),.12,g) for i,n in enumerate(range(a,z,1 if z>a else -1)) if n%12 in(0,2,4,5,7,9,11)]

# 1 strut and poses
rag(0,1.45,.29,TH,1,0)
for i,c in enumerate(((48,60,64,67,76),(47,59,62,67,79),(48,60,64,72,84))):ch(c,1.52+i*.62,.4,-7+i*.6)
# 2 the tiny dumbbell
seq((60,0,64,0,67,0),3.5,.12,.12,-11)
for i in range(26):pn(43+i,4.55+i*.1,.1,-17+i*.34);pn(55+i,4.55+i*.1,.1,-19+i*.34)
gl(72,100,7.15,.3,-8);gl(100,60,7.47,.4,-9);ch((28,36,40,43),7.9,.8,-4);seq((67,0,66,0,65,0,64),8.2,.1,.1,-13)
# 3 cardboard bhai: low and heavy
for i,(l,c) in enumerate(((36,(43,48,51)),(35,(43,47,50)),(34,(41,46,50)),(31,(43,47,50)))):pn(l,9.05+i*.42,.35,-6);pn(l+12,9.05+i*.42,.35,-9)
gl(48,80,10.7,.4,-10);ch((48,55,64,67,72,76),11.15,.7,-6);seq((79,0,83,0,84),11.75,.13,.2,-9);rag(12.4,13.95,.3,TH,-1,4)
# 4 treadmill gets faster and faster
seq((60,64,67,72),14.2,.12,.14,-12);t=14.95;b=.33;kk=0
while t<17.7:
    c,m=CHASE[kk%5];l,l2,tr=CH[c]
    for q in range(4):
        if t>17.7:break
        pn(l if q%2==0 else l2,t,b*.7,-10);ch(tr,t+b/2,b*.35,-16);pn(m[q*2],t,b*.4,-8);pn(m[q*2+1],t+b/2,b*.4,-9);t+=b;b=max(.115,b*.93)
    kk+=1
gl(60,100,17.75,.4,-8);ch((26,27,29,38,41),18.23,1.0,-3);gl(88,52,18.8,.95,-13)
# 5 fan
for i,(l,m) in enumerate(((45,69),(52,72),(44,68),(52,71))):pn(l,20.05+i*.4,.4,-12);pn(m,20.05+i*.4,.4,-11)
for i in range(38):pn((57,60,64,68)[i%4]+(i//8),21.85+i*.075,.09,-16+min(i,20)*.35)
gl(60,102,24.75,.75,-7);seq((96,0,91,0,88),25.6,.14,.2,-13)
# 6 the idea
for i,(l,m) in enumerate(((45,72),(40,68))):pn(l,26.45+i*.34,.4,-11);pn(m,26.45+i*.34,.4,-10)
seq((72,76,79,84,91),27.15,.06,.5,-9)
for i in range(6):pn((72,74,76,77,79,83)[i],27.78+i*.29,.12,-10);pn((48,55)[i%2],27.78+i*.29,.12,-12)
ch((48,55,64,67,72,76,84),29.62,.4,-5);rag(30.0,32.5,.27,TH,1,0)
# 7 water
seq((79,77,76,74,72),33.2,.1,.12,-12)
for i in range(12):pn(76-i,33.75+i*.13,.16,-12);pn(64-i,33.75+i*.13,.16,-14)
pn(43,35.4,.5,-10);pn(48,35.95,.5,-10);pn(36,36.7,1.0,-10)
# 8 name
rag(38.0,41.75,.29,TH,1.5,0);ch((43,59,62,65,71),41.8,.2,-6);ch((36,48,55,60,64,67,72,84),42.1,.8,-3)
# ---- effects
yes=lambda t,g=-8:put(ki('confirmation_001'),t,g,0,None,.2);pop=lambda t,g=-10,r=1:put(sp_(sp('elec_pop'),r),t,g);whoosh=lambda t,g=-14:put(sp('perc_swash'),t,g)
slide=lambda t,r,g,d=.5:put(sp_(sp('guit_e_slide'),r)[:int(d*SR)],t,g)
br=es('breathing_3-112557-A-23');gasp=lambda t,g=-10:put(f(cut(br,2.45,2.95),200),t,g)
tapf=es('footsteps_1-223162-A-25');stp=cut(tapf,onset(tapf),onset(tapf)+.3)
wind=lambda a,d,g:put(f(rng.standard_normal(int(d*SR)),250,1500)*np.sin(np.linspace(0,np.pi,int(d*SR)))**1.3*(1+.5*np.sin(T(d)*13)[:int(d*SR)]),a,g)

for i in range(5):put(stp,.1+i*.327,-12,-.3)
for i in range(3):pop(1.52+i*.62,-8,.8+.15*i)
put(ku('click5'),4.1,-10);cr_=f(rng.standard_normal(int(2.4*SR))*np.interp(T(2.4),[0,2.4],[.1,1])*(np.sin(T(2.4)*2*np.pi*np.linspace(18,34,int(2.4*SR)))>.6),900,4200);put(cr_,4.7,-21)
slide(7.12,2.4,-8,.4);whoosh(7.2,-9);put(sp('drum_tom_lo_soft'),7.9,-2);put(cut(sp('bd_boom'),0,.5,.002,.35),7.9,-7);put(ku('click5'),7.95,-10)
for i in range(3):put(cut(sp('bd_boom'),0,.45,.002,.3),9.1+i*.42,-5);put(sp('drum_tom_lo_soft'),9.1+i*.42,-9)
whoosh(10.75,-8);gasp(11.0,-9);put(sp('perc_impact1'),11.1,-14)
put(ki('confirmation_001'),14.85,-10);
t=14.95;b=.33
while t<17.85:put(stp,t,-13);t+=b;b=max(.075,b*.915)
hum=np.linspace(60,240,int(3.4*SR));put(f(np.sign(np.sin(2*np.pi*np.cumsum(hum)/SR)),80,700)*np.linspace(.2,1,len(hum))*np.minimum(1,(3.4-T(3.4)[:len(hum)])/.1),14.9,-24)
whoosh(17.95,-6);put(sp('drum_tom_lo_soft'),18.23,0);put(cut(sp('bd_boom'),0,.7,.002,.5),18.23,-2);put(sp('elec_twang'),18.28,-12);slide(18.8,.6,-15,.9)
for i in range(3):put(f(cut(br,2.45,2.95),200),20.15+i*.5,-16)
put(ku('click5'),21.72,-5);n_=int(4.6*SR);w_=f(rng.standard_normal(n_),200,1300)*np.interp(T(4.6)[:n_],[0,1.4,3.6,4.6],[0,1,1,0])*(1+.35*np.sin(2*np.pi*14*T(4.6)[:n_]));put(w_,21.8,-19)
rp=f(rng.standard_normal(int(2.2*SR)),700,5200)*(.25+.75*np.abs(np.sin(T(2.2)*70)))*np.minimum(1,T(2.2)/.2);put(rp,22.55,-22)
slide(24.72,2.0,-9,.5);whoosh(24.8,-6);pop(25.75,-12,1.4)
put(ki('confirmation_002'),27.18,-9,0,None,.3);put(ku('click5'),27.55,-9)
for i in range(6):
    d=.24;fr=1500+400*np.sin(T(d)*26)+i*60;put(f(np.sin(2*np.pi*np.cumsum(fr)/SR)+.5*rng.standard_normal(len(fr)),900,4500)*np.minimum(1,T(d)/.02)*np.minimum(1,(d-T(d))/.05),27.76+i*.29,-27)
yes(29.6,-9)
gasp(31.9,-7);pop(31.92,-9)
sl_=es('drinking_sipping_4-188191-A-29');put(cut(sl_,2.25,3.1,.08,.1),32.85,-8)
for i in range(9):put(sp_(ki('drop_003'),1.2+.1*(i%4)),33.3+i*.09,-17)
slide(33.8,.55,-14,1.0)
cr=[x for x in sorted(os.listdir(S+'esc')) if x.startswith('crickets')][0][:-4];put(f(loop(es(cr),2.2,.2,.3),1500),35.0,-18)
for t in(36.5,36.95):put(sp_(ki('tick_002'),.8),t,-12)
lf=es('laughing_3-118487-A-26');o0=onset(lf);put(f(cut(lf,o0,min(o0+1.7,4.9),.03,.4),150),35.9,-15,.4)
whoosh(37.95,-11);pop(38.3,-7,.9);pop(38.45,-8,1.2);pop(38.75,-8,1.4)
ir=rng.standard_normal(int(.8*SR))*np.exp(-T(.8)*6);ir/=np.sqrt((ir**2).sum());w=np.stack([fftconvolve(wet[:,c],np.roll(ir,c*331))[:N] for c in(0,1)],1);fx+=.5*w
r_=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9)
for a,z in((0,3.4),(3.4,9),(9,14),(14,20),(20,26.4),(26.4,31.2),(31.2,38),(38,43)):print(a,'fx %.0f mus %.0f'%(r_(fx[int(a*SR):int(z*SR)]),r_(mus[int(a*SR):int(z*SR)])))
fx*=db(5);e=np.convolve(np.abs(fx).max(1),np.ones(2400)/2400,'same');o=fx+mus*(1-np.clip(e*2.2,0,.5))[:,None];n=int(.3*SR);o[-n:]*=np.linspace(1,0,n)[:,None];o/=np.abs(o).max()/.92;wavfile.write('mix_f9.wav',SR,(o*32767).astype(np.int16))
