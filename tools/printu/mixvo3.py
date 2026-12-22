import io,contextlib,re
with contextlib.redirect_stdout(io.StringIO()):exec(open('snd_f3.py').read())
LN=[(0,1.37,.25,'Raat gyarah baje'),(1.94,2.91,2.3,'Kal submission'),(3.51,4.47,4.4,'Ink khatam'),(5.12,5.97,5.88,'Paper phas gaya'),(6.7,7.72,8.05,'Printer gaya'),(8.52,9.6,9.7,'Par Najam khula hai'),(10.24,11.6,12.12,'Printu shuru'),(11.73,13.0,14.95,'Bhaag bhai bhaag'),(13.67,14.73,19.0,'Gyarah untees'),(15.1,16.25,20.12,'print haath me'),(16.82,17.8,23.75,'Submission done'),(18.74,19.41,25.95,'Najam Print'),(19.67,20.34,26.7,'Amravati'),(20.73,22.74,27.5,'Roz raat 11:30'),(23.3,24.53,29.85,'App abhi')]
src=open('mixvo.py').read();body=src[src.index('vo=np.zeros(N)'):].replace("w0,w1=int(25.2*SR),int(26.62*SR)","w0,w1=int(23.7*SR),int(24.75*SR)").replace("'mix_vo.wav'","'mix_f3vo.wav'")
from scipy.ndimage import maximum_filter1d,uniform_filter1d
_,v=wavfile.read('vo3.wav');v=v.astype(float)/32768
mus*=db(1.5)
q=np.ones(N);q[int(12.05*SR):int(13.4*SR)]=db(-6);q=uniform_filter1d(q,int(.12*SR))[:,None];fx*=q;mus*=q**.5
body=body.replace('fx*db(-2)*g(6)','fx*db(-2)*g(9)').replace('*g(8.5)','*g(10)')
exec(body)
