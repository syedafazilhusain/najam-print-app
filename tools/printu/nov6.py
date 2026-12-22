exec(open('snd_f6.py').read())
e=np.convolve(np.abs(fx).max(1),np.ones(2400)/2400,'same');o=fx+mus*db(2.5)*(1-np.clip(e*1.6,0,.4))[:,None];n=int(.3*SR);o[-n:]*=np.linspace(1,0,n)[:,None];o/=np.abs(o).max()/.92;wavfile.write('mix_f6.wav',SR,(o*32767).astype(np.int16))
r=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9)
for a,z in((0,8.6),(8.6,13.8),(13.8,26.8),(26.8,30.6),(30.6,37.4),(37.4,43.4)):print(a,'fx %.0f mus %.0f'%(r(fx[int(a*SR):int(z*SR)]),r(mus[int(a*SR):int(z*SR)])))
