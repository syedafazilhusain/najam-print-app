import io,contextlib
with contextlib.redirect_stdout(io.StringIO()):exec(open('snd_f6.py').read())
from scipy.ndimage import maximum_filter1d,uniform_filter1d
_,v1=wavfile.read('vo6_1.wav');_,v2=wavfile.read('vo6_2.wav');v=np.concatenate([v1,np.zeros(SR,v1.dtype),v2]).astype(float)/32768;O=len(v1)/SR+1
P=[(0,1.14,1.15,'P Chacha kahan chale'),(1.67,3.77,5.03,'P Line chhodo'),(4.29,5.41,11.15,'P Arre Chacha'),(5.63,6.92,12.35,'P Photo ya file'),(7.59,7.93,13.85,'P Pehla'),(8.16,8.73,14.27,'P File bhejo'),(9.43,9.89,17.62,'P Doosra'),(10.44,11.47,18.05,'P Paise pehle'),(11.73,12.75,20.85,'P Rate fix'),(13.44,13.92,22.45,'P Teesra'),(14.16,14.76,22.95,'P Code milega'),(15.22,16.99,25.32,'P Nahi print ka code'),(17.11,17.75,27.15,'P Code dikhao'),(17.81,18.4,28.3,'P Print le jao'),(18.77,19.55,32.66,'P Line hi nahi'),(20.05,20.84,37.5,'P Najam Print'),(21.33,22.09,38.4,'P File bhejo'),(22.26,22.9,39.2,'P Code dikhao'),(23.14,23.77,40.0,'P Print le jao')]
C_=[(0,.99,2.6,'C Print nikalne'),(1.61,2.76,3.68,'C Lambi line'),(3.46,4.09,7.12,'C Phone se'),(4.91,6.15,8.9,'C Kaagaz kahan'),(6.82,8.32,19.16,'C Thoda kam'),(9.28,10.23,23.85,'C Lottery'),(10.72,11.51,30.8,'C Itni jaldi'),(12.28,13.11,31.72,'C Line kahan'),(14.04,15.53,34.5,'C Gappe')]
LN=sorted(P+[(a+O,b+O,t,n) for a,b,t,n in C_],key=lambda x:x[2])
for a,b in zip(LN,LN[1:]):
    if a[2]+a[1]-a[0]>b[2]:print('OVERLAP',a[3],b[3],round(a[2]+a[1]-a[0]-b[2],2))
src=open('mixvo.py').read();body=src[src.index('vo=np.zeros(N)'):].replace("w0,w1=int(25.2*SR),int(26.62*SR)","w0,w1=int(22.7*SR),int(23.2*SR)").replace("'mix_vo.wav'","'mix_f6vo.wav'").replace('fx*db(-2)*g(6)','fx*db(-1)*g(8)').replace('*g(8.5)','*g(9)')
mus*=db(2)
exec(body)
