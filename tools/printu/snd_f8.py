_H=open('/home/claude/printu/snd2.py').read().split('# ---- recorded effects')[0]
exec(_H.replace('31.6','56.4'))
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
# 1 stroll
rag(0,2.95,.3,TH)
# 2 the line
rag(3.0,4.2,.3,TH,-1,2);ch((44,50,56,62,65,71),4.25,.9,-9);ch((44,50,56),4.85,.5,-13)
# 3 tiptoe, everybody turns, whistling, backing out
seq((57,0,64,0,57,0,63,0),5.95,.11,.12,-12)
for i in range(5):
    u=6.7+i*.41;pn((45,47,48,50,52)[i],u,.12,-9);pn((57,59,60,62,64)[i],u,.1,-12);pn((69,71,72,74,76)[i],u+.2,.08,-13)
ch((41,47,53,59,68,74),8.76,.8,-6)
for i,n in enumerate((76,79,77,76,74,72,74,76,79,84,83,79)):
    d=.17;w=np.arange(int((.2 if i%4!=3 else .3)*SR))/SR;q=np.sin(2*np.pi*hz(n+12)*w+4*np.sin(2*np.pi*5.5*w)*.35)+.04*rng.standard_normal(len(w));e=np.minimum(1,w/.03)*np.minimum(1,(w[-1]-w)/.05);put(q*e,9.75+i*.2,-20,.2,None,.3)
for i in range(8):pn((48,55)[i%2],9.75+i*.3,.14,-15)
# 4 time goes by: a lazy lullaby
for i,(l,m) in enumerate(((48,76),(55,79),(52,72),(55,74),(53,77),(60,81),(55,74),(50,71),(48,72),(55,76))):pn(l,12.3+i*.33,.4,-13);pn(m,12.3+i*.33+.165,.4,-12)
gl(60,90,15.45,.28,-12);rag(15.75,16.9,.24,TH,1,4)
# 5 in love, then the wind
for i,(l,c,m) in enumerate(((48,(64,67),79),(43,(62,65),77),(48,(64,67),84))):
    u=17.05+i*.55;pn(l,u,.4,-11);pn(m,u,.5,-9);ch(c,u+.18,.15,-16);ch(c,u+.36,.15,-16)
for i in range(16):pn(60+i+(i%2)*3,18.75+i*.075,.1,-15+i*.35)
ch((47,53,59,65,68,74),19.95,.55,-6);ch((46,52,58),20.75,.5,-10)
# 6 chase
rag(21.6,25.1,.2,CHASE,1.5);gl(60,98,25.13,.42,-8);gl(98,48,25.57,.46,-9)
ch((28,29,31,36,40),26.05,1.0,-3)
seq((96,93,91,88,86,84,81,79,76,74),26.5,.115,.35,-15)
ch((60,64,67,72),27.55,.3,-10);rag(27.7,28.55,.2,TH,1,0)
# 7 dog
rag(28.6,29.3,.175,TH,0,2);rag(29.35,30.85,.15,CHASE,3)
pn(43,31.5,.5,-11);pn(48,32.1,.5,-11);pn(36,32.9,.9,-11)
# 8 rain, phone
for i,(l,m) in enumerate(((45,72),(52,71),(45,69),(41,69),(48,68),(40,64))):pn(l,33.45+i*.38,.6,-11);pn(m,33.45+i*.38,.6,-10)
seq((72,76,79,84,88,91,96),35.75,.07,.6,-11);rag(36.3,37.95,.27,TH,0,0)
# 9 two taps
rag(38.0,40.8,.28,TH,-2,4);ch((60,67,72,76,84),41.0,.5,-7);rag(41.3,42.3,.25,TH,0,6)
# 10 delivery, wind loses, dog comes back
rag(42.4,44.95,.27,TH,0,0)
for i in range(14):pn(57+(i%4)*3+i//4,45.0+i*.085,.1,-13)
ch((48,55,60,64,67,72,76),46.3,.8,-6);seq((79,0,79,81,79,0,84),46.75,.12,.18,-10);rag(47.6,49.35,.27,TH,-2,2)
# 11 finale
rag(49.4,54.2,.3,TH,1.5,0);seq((79,81,83,84),54.25,.15,.16,-7);ch((48,60,64,67,72),54.95,.2,-6);ch((43,59,62,65,71),55.2,.2,-6);ch((36,48,55,60,64,67,72,84),55.5,.9,-3)
# ---- effects
yes=lambda t,g=-8:put(ki('confirmation_001'),t,g,0,None,.2);pop=lambda t,g=-10,r=1:put(sp_(sp('elec_pop'),r),t,g);whoosh=lambda t,g=-14:put(sp('perc_swash'),t,g)
slide=lambda t,r,g,d=.5:put(sp_(sp('guit_e_slide'),r)[:int(d*SR)],t,g)
br=es('breathing_3-112557-A-23');gasp=lambda t,g=-10:put(f(cut(br,2.45,2.95),200),t,g)
tapf=es('footsteps_1-223162-A-25');stp=cut(tapf,onset(tapf),onset(tapf)+.3)
wind=lambda a,d,g:put(f(rng.standard_normal(int(d*SR)),250,1500)*np.sin(np.linspace(0,np.pi,int(d*SR)))**1.3*(1+.5*np.sin(T(d)*13)[:int(d*SR)]),a,g)
for i in range(9):put(stp,.15+i*.334,-12,.1)
pop(.27,-12)
for i in range(3):put(stp,3.05+i*.31,-12,.4)
pop(4.27,-6,.7);gasp(4.35,-9)
for i in range(5):put(sp_(ki('tick_002'),1.4),6.98+i*.41,-13)
for i in range(4):pop(8.76+i*.05,-9,.8+.1*i)
sn=es('snoring_3-151557-B-28');put(f(cut(sn,1.2,2.95),90),12.6,-9);put(f(cut(sn,1.2,2.95),90),14.2,-10);slide(13.1,.8,-20,1.0)
yes(15.65,-9);put(sp('perc_till'),16.95,-12,0,None,.1)
wind(18.6,2.1,-19);whoosh(19.35,-9);gasp(20.0,-8)
run_=lambda a,z,b:[put(stp,a+i*b,-13) for i in range(int((z-a)/b))]
run_(21.65,23.1,.185);whoosh(23.15,-11);whoosh(24.0,-14);run_(24.1,25.1,.185)
slide(25.15,1.9,-8,.45);put(sp('perc_swoosh'),25.4,-9);put(sp('drum_tom_lo_soft'),26.05,-1);put(cut(sp('bd_boom'),0,.6,.002,.4),26.05,-4);put(sp('elec_twang'),26.1,-13)
for i in range(5):put(sp_(ki('question_002'),1.6+.15*(i%2)),26.35+i*.2,-22)
put(ki('drop_003'),27.5,-10);pop(27.75,-9,1.2)
dg=[x for x in sorted(os.listdir(S+'esc')) if x.startswith('dog')];print(dg[:4]);bk=es(dg[0][:-4]);o0=onset(bk);wf_=cut(bk,o0,min(o0+.4,4.9))
put(wf_,29.3,-8,-.5);whoosh(29.95,-8);pop(30.05,-6,.9);run_(30.1,30.9,.1)
cr=[x for x in sorted(os.listdir(S+'esc')) if x.startswith('crickets')][0][:-4];put(f(loop(es(cr),2.3,.2,.4),1500),30.95,-17)
for t in(32.1,32.55):put(sp_(ki('tick_002'),.8),t,-13)
rn=rng.standard_normal(int(2.8*SR));rn=f(rn,900,7000)*np.minimum(1,T(2.8)/.2)*np.minimum(1,(2.8-T(2.8))/.4);put(rn,33.4,-31)
put(ki('open_002'),35.45,-10);put(ki('confirmation_002'),35.8,-7,0,None,.3);pop(36.1,-9,1.3)
whoosh(38.0,-13);put(ku("click5"),38.95,-9);whoosh(39.12,-19);put(ku("click5"),39.85,-9);put(ku("click5"),40.6,-9);yes(40.95,-14);whoosh(41.0,-17)
mt=rng.standard_normal(1);e=T(1.0);fr=np.linspace(95,60,len(e));put(f(np.sign(np.sin(2*np.pi*np.cumsum(fr)/SR))*.5,60,900)*np.minimum(1,e/.1)*np.minimum(1,(1-e)/.2),42.4,-15,-.3)
put(ku('click5'),43.3,-9);slide(43.2,2.4,-16,.2);pop(44.15,-7,1.2);wind(45.0,1.5,-18);pop(46.35,-9)
run_(47.3,48.05,.11);put(wf_,48.25,-10,-.3)
whoosh(49.4,-10);pop(49.9,-8,.9);pop(50.7,-8,1.1);pop(51.1,-8,1.3);put(wf_,52.6,-9,.4);put(wf_,55.55,-7,.4)
ir=rng.standard_normal(int(.8*SR))*np.exp(-T(.8)*6);ir/=np.sqrt((ir**2).sum());w=np.stack([fftconvolve(wet[:,c],np.roll(ir,c*331))[:N] for c in(0,1)],1);fx+=.5*w
r_=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9)
for a,z in((0,3),(3,5.8),(5.8,12.2),(12.2,17),(17,21.6),(21.6,28.6),(28.6,33.4),(33.4,38),(38,42.4),(42.4,49.4),(49.4,56.4)):print(a,'fx %.0f mus %.0f'%(r_(fx[int(a*SR):int(z*SR)]),r_(mus[int(a*SR):int(z*SR)])))
fx*=db(5);e=np.convolve(np.abs(fx).max(1),np.ones(2400)/2400,'same');o=fx+mus*(1-np.clip(e*2.2,0,.5))[:,None];n=int(.3*SR);o[-n:]*=np.linspace(1,0,n)[:,None];o/=np.abs(o).max()/.92;wavfile.write('mix_f8.wav',SR,(o*32767).astype(np.int16))
