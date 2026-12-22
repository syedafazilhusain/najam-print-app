import numpy as np,subprocess,sys
from scipy.signal import butter,sosfilt,resample_poly,fftconvolve
from scipy.io import wavfile
SR=48000;END=31.6;N=int(END*SR);rng=np.random.default_rng(7);S='/home/claude/sfx/'
fx=np.zeros((N,2));mus=np.zeros((N,2));wet=np.zeros((N,2));db=lambda d:10**(d/20)
C={}
def ld(p,norm=True):
    if p not in C:
        r=subprocess.run(['ffmpeg','-v','error','-i',S+p,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout;x=np.frombuffer(r,np.float32).astype(float);C[p]=x/(np.abs(x).max()+1e-9)
    return C[p]
sp=lambda n:ld('sonic-pi/etc/samples/'+n+'.flac')
ki=lambda n:ld('kenney-interface-sounds/addons/kenney_interface_sounds/'+n+'.wav');ku=lambda n:ld('kenney-ui-audio/addons/kenney_ui_audio/'+n+'.wav');es=lambda n:ld('esc/'+n+'.wav')
def cut(x,a,b,fi=.01,fo=.06):
    x=x[int(a*SR):int(b*SR)].copy();i,o=int(fi*SR),int(fo*SR);x[:i]*=np.linspace(0,1,i);x[-o:]*=np.linspace(1,0,o);return x/(np.abs(x).max()+1e-9)
def sp_(x,r):n=int(len(x)/r);return np.interp(np.arange(n)*r,np.arange(len(x)),x)
def f(x,lo=None,hi=None):
    if lo:x=sosfilt(butter(2,lo,'highpass',fs=SR,output='sos'),x)
    if hi:x=sosfilt(butter(2,hi,'lowpass',fs=SR,output='sos'),x)
    return x
def put(x,t,g=-10,pan=0,b=None,rev=0):
    b=fx if b is None else b;i=int(t*SR);x=x[:max(0,N-i)]*db(g);l,r=np.cos((pan+1)*np.pi/4)*1.41,np.sin((pan+1)*np.pi/4)*1.41
    b[i:i+len(x),0]+=x*l;b[i:i+len(x),1]+=x*r
    if rev:wet[i:i+len(x),0]+=x*l*rev;wet[i:i+len(x),1]+=x*r*rev
T=lambda d:np.arange(int(d*SR))/SR
def onset(x,k=0,th=.35): # start of the k-th hit
    e=np.convolve(np.abs(x),np.ones(480)/480,'same');e/=e.max();i=0;c=-1
    while i<len(e):
        if e[i]>th:
            c+=1
            if c==k:return max(0,i-600)/SR
            i+=int(.18*SR)
        i+=48
    return 0
# ---- recorded effects
sn=es('snoring_3-151557-B-28');put(f(cut(sn,1.2,2.95),90),.25,-9,-.3);put(f(cut(es('snoring_5-233312-A-28'),3.3,4.6),90),2.0,-17,-.7)
tapf=es('footsteps_1-223162-A-25');stp=cut(tapf,onset(tapf),onset(tapf)+.3)
for i in range(5):put(stp,1.35+i*.2855,-14,.2)
put(f(cut(es('breathing_1-30709-A-23'),1.5,2.7,.15,.3),200),2.35,-13,.1) # yawn breath
put(ki('question_001'),3.75,-13);g=es('breathing_3-112557-A-23');put(f(cut(g,2.45,2.95),200),4.24,-6,0,None,.15);put(sp('misc_crow'),4.75,-9,.5,None,.35)
ck=es('clock_tick_1-62849-A-38');o0=onset(ck);tk=cut(ck,o0,o0+.16)
for i in range(17):put(sp_(tk,1.0 if i%2 else 1.18),5.4+i*.135,-9,-.2)
for i,t in enumerate((5.76,6.36,7.01)):put(sp_(sp('elec_pop'),.8+.2*i),t,-6);put(sp('perc_swash'),t,-19)
put(sp_(sp('guit_e_slide'),1.5)[:int(.9*SR)],7.42,-13,.4);put(sp('elec_twang'),8.1,-11,.4);put(f(cut(es('breathing_2-54961-A-23'),.5,2.4,.08,.7),150),8.35,-11)
sl=es('drinking_sipping_4-188191-A-29');put(cut(sl,2.25,3.1,.08,.1),9.65,-8,-.2);put(f(cut(es('breathing_2-54962-A-23'),0,.8,.05,.3),200),10.4,-14)
for t in(10.95,11.3,11.65):put(ku('mouseclick1'),t,-10,.3)
put(sp('perc_swoosh'),12.2,-13);put(ku('click5'),13.1,-4);put(ki('open_002'),13.2,-13)
for i in range(10):put(sp_(ki('tick_002'),1+.05*i),13.55+i*.052,-11)
put(ku('click5'),14.45,-4);put(ki('confirmation_001'),14.88,-6,0,None,.2)
wf=es('footsteps_1-155858-E-25')
hits=[];k=0
while len(hits)<5 and k<14:
    a=onset(wf,k,.25);hits.append(cut(wf,a,min(a+.3,4.9)));k+=1
for i in range(9):put(f(hits[i%5],80),16.35+i*.374,-8,.12*(-1)**i)
for i,t in enumerate((16.8,17.5,18.25,18.95)):put(ki(['question_002','question_004','pluck_001','question_002'][i]),t,-16,[-.3,.4,-.3,.4][i])
for i in range(2):put(f(hits[i],80),19.85+i*.35,-8)
pr=sp('loop_3d_printer');put(f(cut(pr,.3,1.05,.02,.05),150),19.98,-8,-.4);put(ki('drop_003'),20.7,-12,-.4);put(es('laughing_1-73123-A-26')[int(4.15*SR):int(4.16*SR)]*0,20,-90)
put(sp('perc_swash'),20.9,-11);put(ki('confirmation_002'),21.05,-9,0,None,.25)
# shock
put(sp('vinyl_scratch'),22.12,-5);put(f(cut(g,2.45,3.2),200),22.4,-5,0,None,.2)
put(sp_(sp('guit_e_slide'),1.2)[:int(.5*SR)],22.86,-15);put(sp('drum_tom_lo_soft'),23.32,-6);put(sp('perc_swash'),23.3,-16)
dr=sp('drum_roll');put(cut(dr,0,.75,.05,.03),23.52,-11);put(sp('perc_impact1'),24.27,0,0,None,.2);put(sp('drum_splash_hard')[:int(1.2*SR)],24.29,-14)
put(sp('perc_swoosh'),25.0,-11);put(sp('drum_bass_hard'),25.64,-5);put(sp('elec_pop'),25.62,-9)
put(cut(sp('bd_boom'),0,.7,.002,.5),26.22,-7);put(sp('perc_till'),26.25,-4,0,None,.1);put(sp('drum_cymbal_soft')[:int(1.6*SR)],26.24,-15)
put(sp_(sp('elec_pop'),.8),27.32,-6)
cl=es('laughing_3-118487-A-26');put(es('clapping_2-25293-A-22')[int(.0*SR):int(1.9*SR)]*np.linspace(1,.2,int(1.9*SR)),29.6,-17)
# ---- music: plucked ukulele, tabla, kit
def ks(fq,d,br=.5,dec=.996):
    n=int(SR/fq);y=np.zeros(int(d*SR));b=rng.uniform(-1,1,n);b=np.convolve(b,[br/2,1-br,br/2],'same');buf=b.copy();i=0
    out=[]
    while i<len(y):
        m=min(n,len(y)-i);y[i:i+m]=buf[:m];buf=dec*(.5*buf+.5*np.roll(buf,1));i+=n
    return y*np.minimum(1,T(d)/.002)[:len(y)]*np.minimum(1,(d-T(d))/.04)
hz=lambda n:440*2**((n-69)/12);cache={}
def pl(n,d,br=.45,dec=.996):
    k=(n,d,br)
    if k not in cache:
        x=ks(hz(n),d,br,dec);cache[k]=x/np.abs(x).max()
    return cache[k]
def strum(ch,t,g,up=False,d=.32):
    for i,n in enumerate(ch[::-1] if up else ch):put(pl(n,d),t+i*.011,g-(3 if up else 0),.25,mus)
def bs(n,t,g,d=.38):put(f(pl(n,d,.85,.998),None,900),t,g,0,mus)
kick,snr,hat,tm=sp('bd_haus'),sp('drum_snare_soft'),sp('drum_cymbal_closed'),sp('elec_wood')
na,te,ge,dh=sp('tabla_na'),sp('tabla_te1'),sp('tabla_ghe3'),sp('tabla_tun1')
q=60/96;t=.05;i=0
sq=[45,None,52,None,45,51,52,None,43,None,50,None,43,49,50,None]
while t<8.95:
    if sq[i%16]:bs(sq[i%16]-0,t,-10)
    if i%8==0:put(ge,t,-15,-.2,mus)
    if i%8 in(3,6):put(te,t,-19,.2,mus)
    if i%8==4:put(na,t,-18,.1,mus)
    if i%4==2:put(pl([69,72,76,75][i//4%4],.22),t,-17,.3,mus)
    t+=q/2;i+=1
b=60/120
CH=[(60,64,67,72),(57,64,69,72),(57,65,69,72),(59,62,67,71)];BA=[48,45,41,43]
ME=[76,None,79,76,72,None,74,76,76,None,72,None,69,72,74,None,77,None,81,79,77,None,76,74,74,76,74,71,67,None,71,None]
def groove(a,z,g=0,lead=True):
    t=a;i=0
    while t<z-.05:
        k=i%8;c=(i//8)%4;sw=.018 if i%2 else 0
        if k in(0,3,6):bs(BA[c]+(7 if k==6 else 0),t,-9+g)
        if k in(0,4):put(kick,t,-12+g,0,mus)
        if k in(2,6):put(snr,t,-17+g,.05,mus);put(sp('perc_snap'),t,-19+g,.2,mus)
        if i%2:put(hat,t+sw,-25+g,-.3,mus)
        if k in(0,2,3,5,6,7):strum(CH[c],t+sw,-20+g,k in(3,5,7))
        tb=[ge,te,na,te,dh,na,ge,te][k];put(tb,t+sw,-17+g,-.35,mus)
        if k==7:put(te,t+b/4,-20+g,-.35,mus)
        m=ME[i%32]
        if lead and m:put(pl(m+12,.4,.3),t,-14+g,-.1,mus)
        t+=b/2;i+=1
groove(9.1,22.1);groove(25.0,30.5,1)
strum((48,60,64,67,72,76),30.5,-13,False,1.0);put(sp('drum_splash_soft')[:int(1.1*SR)],30.5,-16,0,mus);put(ge,30.5,-10,0,mus)
i1=int(22.14*SR);mus[i1:int(24.99*SR)]=0;mus[i1-400:i1]*=np.linspace(1,0,400)[:,None]
ir=rng.standard_normal(int(.8*SR))*np.exp(-T(.8)*6);ir/=np.sqrt((ir**2).sum());w=np.stack([fftconvolve(wet[:,c],np.roll(ir,c*331))[:N] for c in(0,1)],1);fx+=.5*w
def out(name,mg,fg):
    e=np.convolve(np.abs(fx).max(1),np.ones(2400)/2400,'same');o=fx*db(fg)+mus*db(mg)*(1-np.clip(e*1.6,0,.4))[:,None];o=np.tanh(o*1.3)/1.1;n=int(.3*SR);o[-n:]*=np.linspace(1,0,n)[:,None];o/=np.abs(o).max()/.9;wavfile.write(name,SR,(o*32767).astype(np.int16))
out('mix2.wav',2.5,0);out('bed_for_vo.wav',-7,-4)
r=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9)
for a,z in((0,5.4),(5.4,9.1),(9.1,12.3),(12.3,16.2),(16.2,19.7),(19.7,22.1),(22.1,25),(25,31)):print(a,'fx %.0f mus %.0f'%(r(fx[int(a*SR):int(z*SR)]),r(mus[int(a*SR):int(z*SR)])))
