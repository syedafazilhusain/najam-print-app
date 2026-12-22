import io,contextlib
with contextlib.redirect_stdout(io.StringIO()):exec(open('snd_f5.py').read())
from scipy.ndimage import maximum_filter1d,uniform_filter1d
LN=[(0,.8,.5,'Knock knock'),(1.09,1.55,2.1,'Koi hai'),(2.1,3.56,3.35,'Hello Amravati'),(3.78,4.8,4.98,'Main Printu'),(5.04,6.62,6.2,'Ye meri nayi app'),(6.94,7.74,7.88,'Najam Print'),(8.14,9.16,8.74,'Phone se file'),(9.5,11.2,9.76,'PDF Word photo'),(11.32,12.4,11.42,'sab chalega'),(12.88,13.77,12.6,'Rate pehle'),(14.07,14.9,13.7,'koi surprise'),(15.75,16.45,15.3,'Passport photo'),(16.72,17.31,16.12,'Ye lo'),(17.61,17.99,16.82,'aath'),(18.61,19.13,17.8,'Colour nahi'),(19.54,20.1,18.62,'Ab dekho'),(20.51,21.1,20.2,'A3 bhi'),(21.38,22.5,21.84,'Arre paani'),(22.76,23.63,23.02,'Lamination on'),(24.09,25.37,24.95,'Ghar bhi aata hu'),(25.77,26.31,28.15,'Code dikhao'),(26.65,27.35,29.4,'print le jao'),(27.82,28.27,30.25,'Line'),(28.55,29.55,30.76,'Kaisi line'),(29.74,30.64,32.12,'Dukaan band'),(31.03,32.15,33.72,'So ja bhai'),(32.43,33.33,35.75,'Najam Print'),(33.47,34.28,36.68,'ab Amravati me'),(34.62,35.64,38.35,'Abhi download')]
src=open('mixvo.py').read();body=src[src.index('vo=np.zeros(N)'):].replace("w0,w1=int(25.2*SR),int(26.62*SR)","w0,w1=int(35.1*SR),int(36.5*SR)").replace("'mix_vo.wav'","'mix_f5vo.wav'").replace('fx*db(-2)*g(6)','fx*db(-2)*g(9)').replace('*g(8.5)','*g(10)')
_,v=wavfile.read('vo5.wav');v=v.astype(float)/32768
mus*=db(1.5)
exec(body)
