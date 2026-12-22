exec(open('/home/claude/printu/snd2.py').read().split('# ---- recorded effects')[0])
_S=open('/home/claude/printu/snd_f2.py').read()
exec(_S[_S.index('def loop('):_S.index('# 1 inside')]);exec(_S[_S.index('# ---- music'):_S.index('sneak(.05')])
kb=es('keyboard_typing_1-62594-A-32');cr=es('crickets_3-129678-A-13');g=es('breathing_3-112557-A-23')
# 1 typing at eleven
put(f(loop(cr,4.2),500),0,-25,.3);put(cut(kb,1.3,3.35,.02,.03),.05,-8)
ck=es('clock_tick_1-62849-A-38');o0=onset(ck);tk=cut(ck,o0,o0+.16)
for i in range(4):put(sp_(tk,1.18 if i%2 else 1),.1+i*.5,-15,-.4)
put(ku('click5'),1.93,-5);put(ki('confirmation_001'),2.02,-8,0,None,.2);put(sp('elec_pop'),2.05,-10)
# 2 the printer
pr=sp('loop_3d_printer')
put(f(sp_(cut(pr,.1,.95,.02,.05),.62),90),4.42,-6);put(ki('error_006'),5.25,-7);put(ki('error_006'),5.45,-7)
crk=es('door_wood_creaks_1-51805-A-33')
for i,t in enumerate((5.85,6.4,6.9)):put(f(sp_(cut(crk,.75,1.4,.02,.08),1.0+.25*i),200),t,-13+i*1.5,(-1)**i*.3)
put(f(sp_(cut(pr,.1,1.2,.1,.02),.5),80),5.95,-13);put(f(sp_(cut(pr,.1,1.3,.1,.02),1.1),80),6.4,-9)
put(cut(sp('drum_roll'),0,.55,.1,.02),6.78,-14)
bm=es('fireworks_2-117615-A-48');put(cut(sp('bd_boom'),0,.8,.002,.5),7.35,-4,0,None,.2);put(f(cut(es('glass_breaking_2-141563-A-39'),0,1.3,.005,.5),300),7.36,-10);put(sp('perc_impact1'),7.35,-3)
for i in range(6):put(sp_(sp('elec_plip'),.7+.4*rng.random()),7.6+i*.17,-14-i,(-1)**i*.5)
put(f(cut(g,2.45,3.3),200),8.1,-12);put(ki('error_004'),8.75,-14)
# 3 open!
put(f(loop(cr,2.6),500),9.4,-24,-.3);put(sp('perc_swoosh'),9.35,-13);put(ki('confirmation_002'),9.9,-6,0,None,.25);put(ku('click5'),10.82,-4);put(ki('confirmation_001'),11.05,-7,0,None,.2)
# 4 Printu prints
put(f(loop(sp_(cut(pr,.2,1.8,.05,.05),1.45),2.6),150),12.05,-14,-.4)
for i in range(10):put(sp('perc_swash'),12.12+i*.2,-19,-.3+i*.05);put(ki('drop_003'),12.58+i*.2,-19,.2)
sl=es('drinking_sipping_4-188191-A-29');put(cut(sl,2.25,3.0,.08,.1),13.35,-11,.3)
# 5 run
wf=es('footsteps_1-155858-E-25');hits=[];k=0
while len(hits)<5 and k<14:a=onset(wf,k,.25);hits.append(cut(wf,a,min(a+.2,4.9)));k+=1
for i in range(20):put(f(sp_(hits[i%5],1.15),80),14.85+i*.1848,-9,.1*(-1)**i)
br=es('breathing_1-30709-C-23')
put(f(sp_(cut(br,0,4.6,.1,.3),1.3),300),14.9,-14,.2)
for t,g_ in((15.9,-11),(16.5,-13),(17.7,-12)):put(bark if t<17 else bark2,t,g_,-.5)
for i in range(8):put(sp_(tk,1.5),16.75+i*.2,-10,.4)
# 6 made it
put(f(sp_(sp('vinyl_scratch'),.8),200),18.62,-13,.4);put(sp('perc_swash'),18.75,-10,.3);put(f(cut(br,1,2.3,.05,.4),300),19.0,-13,.4)
put(sp('perc_swash'),20.15,-12);put(ki('confirmation_004'),20.35,-9,0,None,.25)
cl=es('clapping_2-25293-A-22');a=onset(cl);put(sp('perc_snap'),21.22,-2,0,None,.35);put(cut(cl,a,a+.16,.002,.08),21.22,-3,0,None,.3);put(sp('drum_splash_soft')[:int(.9*SR)],21.23,-15);put(small,22.2,-12)
# 7 morning
rs=es('rooster_1-34119-A-1');put(f(cut(rs,.1,1.75,.03,.2),300),23.22,-6,-.4,None,.25);put(f(cut(es('chirping_birds_2-122616-A-14'),2.4,4.4,.05,.4),900),23.9,-20,.4)
snr_=es('snoring_3-151557-B-28');put(f(cut(snr_,1.2,2.45,.1,.3),90),24.55,-8)
# 8 end
put(sp('perc_swash'),25.75,-12)
for t in(26.3,26.65,27.2):put(sp('elec_pop'),t,-9)
put(sp_(sp('elec_pop'),.8),27.8,-6);put(sp('perc_bell')[:int(1.0*SR)],26.68,-16,0,None,.2);put(bark,30.4,-14,-.1)
# ---- music
sneak(.05,2.0,.6,2);strum(CH[0],2.05,-13,False,.5);strum(CH[3],2.45,-13,False,.9)
sneak(4.25,7.25,.46,1)
groove(9.95,12.05,-3);groove(12.05,18.55);groove(20.35,23.1,-1);groove(25.85,30.6,1)
strum((50,57,62,66,69,74),30.62,-12,False,.9);put(ge,30.62,-10,0,mus);put(sp('drum_splash_soft')[:int(.9*SR)],30.62,-17,0,mus)
ir=rng.standard_normal(int(.8*SR))*np.exp(-T(.8)*6);ir/=np.sqrt((ir**2).sum());w=np.stack([fftconvolve(wet[:,c],np.roll(ir,c*331))[:N] for c in(0,1)],1);fx+=.5*w
