exec(open('/home/claude/printu/snd2.py').read().split('# ---- recorded effects')[0])
def loop(x,d,fi=.15,fo=.3):
    n=int(d*SR);r=np.tile(x,n//len(x)+1)[:n].copy();a,b=int(fi*SR),int(fo*SR);r[:a]*=np.linspace(0,1,a);r[-b:]*=np.linspace(1,0,b);return r
rn=es('rain_1-50060-A-10');wd=es('wind_5-117773-A-16');en=es('engine_4-186935-A-44')[:int(3.4*SR)];th=es('thunderstorm_4-156993-A-19');ds=es('dog_2-118964-A-0');db2=es('dog_2-118072-A-0');crk=es('door_wood_creaks_1-51805-A-33')
bark=cut(ds,0,.85,.003,.2);bark2=cut(db2,.2,.95,.01,.2);small=cut(es('dog_3-163459-A-0'),.2,1.1,.01,.1)
# 1 inside, rain outside
put(f(loop(rn,3.6),None,1100),0,-15);put(f(cut(th,.6,3.2,.05,1.2),None,1400),1.0,-7,-.4,None,.2)
g=es('breathing_3-112557-A-23');put(f(cut(g,2.45,2.95),200),1.12,-8);put(f(cut(es('breathing_2-54961-A-23'),.5,2.2,.08,.7),150),1.85,-12)
# 2 one tap
put(sp('perc_swoosh'),3.55,-13);put(ku('click5'),4.22,-5);put(ki('toggle_001'),4.25,-10);put(ku('click5'),5.1,-4);put(ki('confirmation_001'),5.22,-7,0,None,.2)
# 3 off he goes
put(f(loop(sp_(en,1.35),1.5),60,3500),6.0,-17);put(sp('elec_ping'),6.62,-14)
hn=es('car_horn_2-54086-A-43');put(f(sp_(cut(hn,0,.26,.004,.05),1.55),300),6.85,-11);put(f(sp_(cut(hn,0,.26,.004,.05),1.55),300),7.08,-11)
t_=T(1.2);put(f(np.interp(np.cumsum(1.35+1.0*t_/1.2),np.arange(len(en)),en)*np.linspace(1,.2,len(t_)),60,4500),7.4,-11,.2);put(sp('perc_swash'),7.42,-12)
# 4 wind
put(f(loop(sp_(en,1.7),3.6),80,3000),8.5,-23);put(f(loop(wd,3.6,.5,.5),120),8.5,-10,.1)
fl=rng.standard_normal(int(2.4*SR));tt=T(2.4);put(f(fl,500,5000)*(.25+.75*np.abs(np.sin(2*np.pi*10.5*tt))**2)*np.minimum(1,tt/.3)*np.minimum(1,(2.4-tt)/.3)*.3,9.3,-13)
put(sp('perc_swash'),9.1,-10);put(sp_(sp('guit_e_slide'),1.7)[:int(.7*SR)],10.05,-13,.3);put(sp('perc_swoosh'),11.65,-14)
# 5 rain, lamination
put(f(cut(es('thunderstorm_3-144891-B-19'),.7,3.4,.02,1.2),50),12.1,-5,0,None,.2);put(f(loop(rn,4.5,.05,.4),200),12.1,-15);put(f(loop(sp_(en,1.2),4.5),60,2500),12.1,-24)
put(sp_(sp('guit_e_slide'),.8)[:int(1.0*SR)],12.75,-15);put(sp('elec_pop'),14.2,-3);put(ki('maximize_006'),14.2,-9);put(ki('confirmation_002'),14.5,-8,0,None,.25)
for i in range(7):put(sp_(sp('elec_plip'),1.1+.2*rng.random()),14.6+i*.27,-22,(-1)**i*.4)
# 6 dog
put(f(loop(sp_(en,1.9),3.6),80,3800),16.6,-19)
for t,b_,g_ in((16.75,bark,-12),(17.35,bark,-13),(17.8,bark2,-10),(18.3,bark,-13)):put(b_,t,g_,-.5)
put(f(cut(g,2.45,2.95),200),17.08,-9);put(sp('perc_swoosh'),18.6,-9,-.3);put(sp('drum_tom_lo_soft'),19.05,-6);put(ki('question_001'),19.2,-13);put(small,19.5,-9,-.4)
# 7 at the door
def ding(fq,d=1.3):t=T(d);return (np.sin(2*np.pi*fq*t)+.35*np.sin(2*np.pi*fq*2.76*t)*np.exp(-t*7)+.15*np.sin(2*np.pi*fq*5.4*t)*np.exp(-t*16))*np.exp(-t*3.2)*np.minimum(1,t/.002)
put(ding(659),20.52,-9,-.2,None,.3);put(ding(523),20.86,-9,-.2,None,.3);put(f(sp_(cut(crk,.7,1.6,.03,.15),1.3),150),21.12,-13);put(sp('perc_door')[:int(.5*SR)],21.1,-14)
put(sp('perc_swash'),21.98,-13);put(sp('elec_pop'),22.4,-11);put(ki('confirmation_004'),22.75,-8,0,None,.3);put(small,23.4,-12,.1)
cl=es('clapping_2-25293-A-22');put(cut(cl,0,1.9,.05,.9),22.9,-15)
# 8 end
put(sp('perc_swash'),25.15,-10);put(f(loop(sp_(en,1.5),.8,.03,.4),60,3500),25.2,-16);put(f(sp_(cut(hn,0,.24,.004,.05),1.55),300),26.0,-14)
for t in(25.8,26.22,27.1):put(sp('elec_pop'),t,-9)
put(sp_(sp('elec_pop'),.8),27.6,-6);put(bark,30.35,-14,-.2)
# ---- music
def ks(fq,d,br=.5,dec=.996):
    n=int(SR/fq);y=np.zeros(int(d*SR));b=rng.uniform(-1,1,n);buf=np.convolve(b,[br/2,1-br,br/2],'same');i=0
    while i<len(y):
        m=min(n,len(y)-i);y[i:i+m]=buf[:m];buf=dec*(.5*buf+.5*np.roll(buf,1));i+=n
    return y*np.minimum(1,T(d)/.002)[:len(y)]*np.minimum(1,(d-T(d))/.04)
hz=lambda n:440*2**((n-69)/12);cache={}
def pl(n,d,br=.45,dec=.996):
    k=(n,d,br)
    if k not in cache:x=ks(hz(n),d,br,dec);cache[k]=x/np.abs(x).max()
    return cache[k]
def strum(ch,t,g,up=False,d=.28):
    for i,n in enumerate(ch[::-1] if up else ch):put(pl(n,d),t+i*.009,g-(3 if up else 0),.25,mus)
def bs(n,t,g,d=.34):put(f(pl(n,d,.85,.998),None,900),t,g,0,mus)
kick,snr,hat=sp('bd_haus'),sp('drum_snare_soft'),sp('drum_cymbal_closed')
na,te,ge,dh=sp('tabla_na'),sp('tabla_te1'),sp('tabla_ghe3'),sp('tabla_tun1')
def sneak(a,z,q=.6,g=0):
    sq=[45,None,52,None,45,51,52,None,43,None,50,None,43,49,50,None];t=a;i=0
    while t<z-.05:
        if sq[i%16]:bs(sq[i%16],t,-10+g)
        if i%8 in(3,6):put(te,t,-19+g,.2,mus)
        if i%8==4:put(na,t,-18+g,.1,mus)
        if i%4==2:put(pl([69,72,76,75][i//4%4],.22),t,-17+g,.3,mus)
        t+=q/2;i+=1
CH=[(62,66,69,74),(59,66,71,74),(55,62,67,71),(57,61,64,69)];BA=[50,47,43,45]  # D Bm G A
ME=[78,None,81,78,74,None,76,78,74,None,71,74,None,71,69,None,71,74,76,None,79,78,76,74,73,76,None,81,79,76,73,None]
b=60/136
def groove(a,z,g=0,o=0):
    t=a;i=o
    while t<z-.05:
        k=i%8;c=(i//8)%4
        if k in(0,3,6):bs(BA[c]+(7 if k==6 else 0),t,-9+g)
        if k in(0,4):put(kick,t,-12+g,0,mus)
        if k in(2,6):put(snr,t,-17+g,.05,mus);put(sp('perc_snap'),t,-19+g,.2,mus)
        put(hat,t,-27+g+(i%2)*3,-.3,mus)
        if k in(0,2,3,5,6,7):strum(CH[c],t,-20+g,k in(3,5,7))
        put([ge,te,na,te,dh,na,ge,te][k],t,-16+g,-.35,mus)
        if k in(3,7):put(te,t+b/4,-20+g,-.35,mus)
        m=ME[i%32]
        if m:put(pl(m+12,.36,.3),t,-14+g,-.1,mus)
        t+=b/2;i+=1
sneak(.05,3.6,.6,3);strum(CH[3],5.25,-15,False,.7);groove(6.0,12.05);sneak(12.4,14.1,.5);groove(14.22,20.35);groove(22.55,25.1,-3);groove(25.2,30.7,1)
strum((50,57,62,66,69,74),30.72,-12,False,.85);put(ge,30.72,-10,0,mus);put(sp('drum_splash_soft')[:int(.8*SR)],30.72,-17,0,mus)
ir=rng.standard_normal(int(.8*SR))*np.exp(-T(.8)*6);ir/=np.sqrt((ir**2).sum());w=np.stack([fftconvolve(wet[:,c],np.roll(ir,c*331))[:N] for c in(0,1)],1);fx+=.5*w
