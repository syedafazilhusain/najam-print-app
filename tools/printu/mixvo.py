import io,contextlib
with contextlib.redirect_stdout(io.StringIO()):exec(open('snd2.py').read().split("def out(name")[0])
from scipy.ndimage import maximum_filter1d,uniform_filter1d
_,v=wavfile.read('vo.wav');v=v.astype(float)/32768
LN=[(0,1.2,.15,'Ek print chahiye tha'),(1.79,2.88,2.0,'Aur line'),(3.41,4.55,3.2,'itni lambi'),(5.57,6.5,5.55,'Do ghante baad'),(7.41,8.12,9.2,'Aur Printu?'),(8.86,9.79,10.55,'Wo to ghar par hai'),(10.4,11.6,12.72,'App me file daali'),(11.86,12.67,14.97,'order ho gaya'),(13.27,13.69,16.55,'Line?'),(14.05,14.69,17.2,'Kaisi line?'),(15.06,15.82,19.88,'Seedha aaya'),(16.1,16.7,21.0,'print le gaya'),(17.1,18.32,25.3,'Najam Print'),(18.76,20.76,26.95,'Black and white...'),(21.17,22.31,29.4,'App abhi')]
vo=np.zeros(N)
rm=lambda x:np.sqrt((x[np.abs(x)>.02]**2).mean())
for a,b_,t,_ in LN:
    x=v[int(a*SR):int(b_*SR)].copy();n=int(.012*SR);x[:n]*=np.linspace(0,1,n);x[-n:]*=np.linspace(1,0,n)
    x*=np.clip(.13/rm(x),.6,1.7);i=int(t*SR);vo[i:i+len(x)]+=x
x=f(vo,85);x=x+.35*f(f(vo,2500),6500)            # clear on a phone speaker
e=np.sqrt(uniform_filter1d(x**2,int(.012*SR))+1e-9);x*=np.minimum(1,(e/.11)**-.45)   # gentle compression
x*=.17/rm(x)
pres=uniform_filter1d(maximum_filter1d((np.sqrt(np.maximum(uniform_filter1d(vo**2,2400),0))>.012).astype(float),int(.22*SR)),int(.12*SR))
g=lambda d:10**(-d*pres/20)[:,None]
w0,w1=int(25.2*SR),int(26.62*SR);k=np.ones(N);k[w0:w1]=db(-7.5);k=uniform_filter1d(k,int(.08*SR));fx*=k[:,None]
e2=np.convolve(np.abs(fx).max(1),np.ones(2400)/2400,'same')
bed=fx*db(-2)*g(6)+mus*db(1.0)*(1-np.clip(e2*1.6,0,.4))[:,None]*g(8.5)
o=bed*.8+x[:,None]*1.0;n=int(.3*SR);o[-n:]*=np.linspace(1,0,n)[:,None];o/=np.abs(o).max()/.92
wavfile.write('mix_vo.wav',SR,(o*32767).astype(np.int16))
m=pres>.9;r=lambda z:20*np.log10(np.sqrt((z**2).mean()));print('voice over bed: %.1f dB'%(r(x[m])-r((bed*.8)[m].mean(1))))
for a,b_,t,s in LN:
    i,j=int(t*SR),int((t+b_-a)*SR);print(f'{t:5.2f}-{t+b_-a:5.2f} {r(x[i:j])-r((bed*.8)[i:j].mean(1)):5.1f} dB  {s}')
