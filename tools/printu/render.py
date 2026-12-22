import sys,base64,subprocess,os
from shot import page;from playwright.sync_api import sync_playwright
i,n=int(sys.argv[1]),int(sys.argv[2]);film=sys.argv[3] if len(sys.argv)>3 else 'film';END=float(sys.argv[4]) if len(sys.argv)>4 else 31.6;T=round(END*30);a,b=T*i//n,T*(i+1)//n;f=f'{film}_{i}.tmp.mp4'
with sync_playwright() as p:
    br,g=page(p,film);ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-r','30','-i','-','-c:v','libx264','-crf','17','-preset','veryfast','-pix_fmt','yuv420p','-r','30','-vf','scale=out_color_matrix=bt709:out_range=tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',f],stdin=subprocess.PIPE)
    for k in range(a,b):ff.stdin.write(base64.b64decode(g.evaluate(f'frame({(k+.01)/30})').split(',')[1]))
    ff.stdin.close();assert ff.wait()==0;os.rename(f,f'{film}_{i}.mp4');br.close()
print('done',i,b-a)
