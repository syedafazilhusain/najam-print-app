_H=open('/home/claude/printu/snd2.py').read().split('# ---- recorded effects')[0]
assert '31.6' in _H;exec(_H.replace('31.6','41.2'))
_S=open('/home/claude/printu/snd_f2.py').read()
exec(_S[_S.index('def loop('):_S.index('# 1 inside')]);exec(_S[_S.index('# ---- music'):_S.index('sneak(.05')])
yes=lambda t,g=-8:put(ki('confirmation_001'),t,g,0,None,.2);pop=lambda t,g=-10,r=1:put(sp_(sp('elec_pop'),r),t,g)
whoosh=lambda t,g=-13:put(sp('perc_swash'),t,g)
# 1 knocks on glass, a squeak, the breath, back off
for t in(.42,.72,1.02):put(f(sp('elec_wood'),250),t,-3,.3,None,.25);put(ki('glass_002'),t,-11,.3)
put(sp_(sp('guit_e_slide'),2.0)[:int(.4*SR)],1.6,-15);put(ki('drop_003'),1.85,-9)
br=es('breathing_3-112557-A-23')
put(f(cut(br,2.45,2.95),200),2.95,-11);pop(3.3,-6);whoosh(3.3,-12);yes(3.75,-9)
# 2 the bow and the phone
pop(4.75,-10);whoosh(5.05,-17);whoosh(6.2,-11);put(sp('drum_tom_lo_soft'),6.55,-8);put(ki('confirmation_002'),6.65,-8,0,None,.3);put(ku('click5'),7.2,-9)
# 3 three files
whoosh(8.7,-13)
for i,t in enumerate((9.1,9.55,10.0)):put(sp('perc_swoosh'),t,-16,.3);pop(t+.52,-5,.85+.18*i)
yes(10.72,-6)
# 4 price
whoosh(12.2,-13);put(ki('question_001'),12.7,-14);put(sp('perc_till'),13.55,-8,0,None,.1)
# 5 passport, colour, A3, lamination
whoosh(15.2,-13);put(ku('mouseclick1'),16.0,-2);put(f(sp('drum_cymbal_soft')[:int(.5*SR)],2500),16.02,-14)
for i in range(6):pop(16.15+i*.07,-15,1+.09*i)
put(sp_(sp('guit_e_slide'),.75)[:int(.55*SR)],17.75,-15);put(sp('perc_swash'),18.2,-9)
for i,n in enumerate((74,78,81,86)):pass
whoosh(19.7,-15);put(sp_(sp('elec_twang'),1.3),20.05,-10);put(sp('drum_bass_hard'),20.3,-4);put(sp('drum_tom_lo_soft'),20.32,-6)
rn=es('rain_1-50060-A-10');put(f(loop(rn,2.6,.05,.3),200),21.8,-15);put(f(cut(es('thunderstorm_3-144891-B-19'),.7,2.4,.02,1.0),50),21.8,-9)
put(f(cut(br,2.45,2.95),200),22.0,-12);pop(22.42,-3);put(ki('maximize_006'),22.42,-9);put(ki('confirmation_002'),22.75,-9,0,None,.25)
# 6 scooter
en=es('engine_4-186935-A-44')[:int(3.4*SR)];put(f(loop(sp_(en,1.6),3.6,.05,.3),80,3300),24.4,-19);hn=es('car_horn_2-54086-A-43');horn=f(sp_(cut(hn,0,.26,.004,.05),1.55),300)
put(horn,24.75,-14);put(sp('perc_swoosh'),26.1,-12);put(sp('drum_tom_lo_soft'),26.9,-8);put(horn,27.1,-15);put(horn,27.32,-15)
# 7 counter
whoosh(28.0,-14);put(ki('open_002'),28.6,-12);pr=sp('loop_3d_printer');put(f(cut(pr,.3,1.1,.02,.05),150),28.85,-12);whoosh(29.55,-14);yes(29.85,-6)
cl=es('clapping_2-25293-A-22');put(cut(cl,0,1.6,.05,.8),30.1,-17)
# 8 night: crickets, the stretch, a snore
ck=es(sorted(__import__('os').listdir('/home/claude/sfx/esc'))[[x.startswith('crickets') for x in sorted(__import__('os').listdir('/home/claude/sfx/esc'))].index(True)][:-4]);put(f(loop(ck,3.2,.2,.4),1500),32.0,-20)
put(f(cut(es('breathing_1-30709-A-23'),1.5,2.7,.15,.3),200),32.5,-9);put(ki('question_004'),33.62,-15);put(f(cut(es('snoring_3-151557-B-28'),1.2,2.3),90),34.25,-10)
# 9 end
whoosh(35.15,-9)
for i in range(5):pop(35.3+i*.07,-9,.8+.12*i)
put(sp('drum_splash_soft')[:int(.9*SR)],35.4,-11);put(cut(cl,0,2.4,.05,1.2),35.5,-15);pop(35.9,-10);pop(36.65,-6,.8)
# music
sneak(.05,3.2,.6,2);strum(CH[0],3.5,-12,False,.6);groove(4.7,15.15,-2);groove(15.2,21.75,-1);groove(22.42,31.9,-1)
for i,n in enumerate((74,71,69,66,64,62)):put(pl(n,.6),32.2+i*.42,-14,.1,mus)
groove(35.2,40.1,1);strum((50,57,62,66,69,74),40.12,-11,False,.95);put(ge,40.12,-10,0,mus)
ir=rng.standard_normal(int(.8*SR))*np.exp(-T(.8)*6);ir/=np.sqrt((ir**2).sum());w=np.stack([fftconvolve(wet[:,c],np.roll(ir,c*331))[:N] for c in(0,1)],1);fx+=.5*w
