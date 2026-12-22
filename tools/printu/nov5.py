exec(open('snd_f5.py').read())
e=np.convolve(np.abs(fx).max(1),np.ones(2400)/2400,'same');o=fx+mus*db(2.5)*(1-np.clip(e*1.6,0,.4))[:,None];n=int(.3*SR);o[-n:]*=np.linspace(1,0,n)[:,None];o/=np.abs(o).max()/.92;wavfile.write('mix_f5.wav',SR,(o*32767).astype(np.int16))
r=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9)
for a,z in((0,3.3),(3.3,8.7),(8.7,15.2),(15.2,24.4),(24.4,32),(32,35.2),(35.2,41.2)):print(a,'fx %.0f mus %.0f'%(r(fx[int(a*SR):int(z*SR)]),r(mus[int(a*SR):int(z*SR)])))
