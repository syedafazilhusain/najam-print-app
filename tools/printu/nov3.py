exec(open('snd_f3.py').read())
e=np.convolve(np.abs(fx).max(1),np.ones(2400)/2400,'same');o=fx+mus*db(2.5)*(1-np.clip(e*1.6,0,.4))[:,None];n=int(.3*SR);o[-n:]*=np.linspace(1,0,n)[:,None];o/=np.abs(o).max()/.92;wavfile.write('mix_f3.wav',SR,(o*32767).astype(np.int16))
r=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9)
for a,z in((0,4.2),(4.2,7.3),(7.3,9.4),(9.4,12),(12,14.8),(14.8,18.6),(18.6,23.2),(23.2,25.8),(25.8,31)):print(a,'fx %.0f mus %.0f'%(r(fx[int(a*SR):int(z*SR)]),r(mus[int(a*SR):int(z*SR)])))
