import io,contextlib
with contextlib.redirect_stdout(io.StringIO()):exec(open('snd_f7.py').read())
from scipy.ndimage import maximum_filter1d,uniform_filter1d
LN=[(0,.87,.2,'Suno suno'),(.98,2.52,1.85,'Print ki nayi app'),(2.72,3.69,4.2,'Najam Print'),(4.07,6.4,5.3,'Ghar se'),(6.9,7.75,8.08,'Isme kya'),(8.11,9.56,8.98,'Colour'),(9.91,11.27,10.45,'Passport'),(11.47,12.42,11.82,'Smile free'),(12.95,14.28,12.95,'ID card'),(14.63,15.3,14.68,'Aur bhi'),(15.48,18.0,15.48,'Photo lamination sticker'),(18.32,19.02,18.75,'Ghar bhi'),(19.22,21.03,19.6,'das km'),(21.49,22.58,22.5,'Dhamaka offer'),(22.78,23.86,23.68,'Black and white'),(23.94,24.36,24.86,'sirf'),(24.49,25.1,25.3,'ek rupaya'),(25.36,26.65,26.05,'28 Feb'),(27.02,28.29,27.35,'Ek rupaye me kya'),(28.57,29.27,28.68,'Print aata hai'),(29.72,30.44,29.5,'App chahiye'),(30.56,31.95,30.35,'Scan karo'),(32.16,33.15,32.3,'Najam Print')]
for a,b in zip(LN,LN[1:]):
    if a[2]+a[1]-a[0]>b[2]+.05:print('OVERLAP',a[3],b[3],round(a[2]+a[1]-a[0]-b[2],2))
_,v=wavfile.read('vo7.wav');v=v.astype(float)/32768;mus*=db(1.5)
src=open('mixvo.py').read();body=src[src.index('vo=np.zeros(N)'):].replace("w0,w1=int(25.2*SR),int(26.62*SR)","w0,w1=int(23.9*SR),int(24.9*SR)").replace("'mix_vo.wav'","'mix_f7vo.wav'").replace('fx*db(-2)*g(6)','fx*db(-2)*g(9)').replace('*g(8.5)','*g(10)')
exec(body)
