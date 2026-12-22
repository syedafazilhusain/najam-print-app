import io,contextlib,re
with contextlib.redirect_stdout(io.StringIO()):exec(open('snd_f2.py').read())
LN=[(0,1.12,.15,'Baahar baarish'),(1.41,2.3,1.85,'aur print chahiye'),(3.0,3.7,3.95,'Bas ek tap'),(4.46,5.2,6.05,'Printu nikla'),(5.85,7.11,7.12,'Amravati ki sadkon par'),(7.77,8.52,8.75,'Hawa aayi'),(9.15,9.79,10.2,'Patang ban gaya'),(10.47,11.25,12.35,'Baarish aayi'),(11.91,13.08,14.35,'Lamination on'),(13.93,14.89,16.95,'Kutta bhi aaya'),(15.65,16.35,19.2,'Dost ban gaya'),(17.07,17.49,22.4,'Print,'),(17.97,19.07,22.85,'ekdum safe'),(19.73,20.37,25.4,'Najam Print'),(20.9,22.56,26.4,'Ab Amravati me home delivery'),(23.07,24.17,28.5,'App abhi download karo')]
src=open('mixvo.py').read();body=src[src.index('vo=np.zeros(N)'):].replace("w0,w1=int(25.2*SR),int(26.62*SR)","w0,w1=int(25.25*SR),int(26.2*SR)").replace("'mix_vo.wav'","'mix_f2vo.wav'")
from scipy.ndimage import maximum_filter1d,uniform_filter1d
_,v=wavfile.read('vo2.wav');v=v.astype(float)/32768
mus*=db(1.5)
body=body.replace('fx*db(-2)*g(6)','fx*db(-2)*g(9)').replace('*g(8.5)','*g(10)')
exec(body)
