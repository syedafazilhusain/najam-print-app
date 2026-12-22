import numpy as np,sys,subprocess,re
from scipy.io import wavfile
from scipy.signal import resample_poly,butter,sosfilt
from scipy.ndimage import maximum_filter1d,uniform_filter1d
MIX,LST,OUT=sys.argv[1:4]
sr,x=wavfile.read(MIX);x=x/32768;x=sosfilt(butter(2,35,'highpass',fs=sr,output='sos'),x,axis=0)
def run(g,c=.66):
    y=x*10**(g/20);pk=np.abs(resample_poly(y,4,1,axis=0)).max(1)[:len(y)*4].reshape(-1,4).max(1)
    k=np.minimum(1,c/np.maximum(maximum_filter1d(pk,481),1e-9));k=uniform_filter1d(k,241);k=np.minimum(k,np.minimum(1,c/np.maximum(pk,1e-9)));y=y*k[:,None]
    wavfile.write('m.wav',sr,(y*32767).astype(np.int16))
    subprocess.run(f'ffmpeg -y -loglevel error -f concat -i {LST} -i m.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart {OUT}',shell=True)
    t=subprocess.run(f'ffmpeg -hide_banner -i {OUT} -af ebur128=peak=true -f null -',shell=True,capture_output=True,text=True).stderr;return float(re.findall(r'I:\s+(-[\d.]+)',t)[-1]),float(re.findall(r'Peak:\s+(-?[\d.]+)',t)[-1])
g=float(sys.argv[4]) if len(sys.argv)>4 else 4
for _ in range(3):
    i,p=run(g,.76);print(round(g,1),i,p)
    if abs(i+14.2)<.4:break
    g+=-14.2-i
