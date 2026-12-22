import sys,base64,io,time
from shot import page;from playwright.sync_api import sync_playwright;from PIL import Image
ts=[float(x) for x in sys.argv[2].split(',')];n=min(6,len(ts))
with sync_playwright() as p:
    b,g=page(p,sys.argv[3] if len(sys.argv)>3 else 'film');t0=time.time();S=300;rows=(len(ts)+n-1)//n;o=Image.new('RGB',(S*n,int(S*16/9)*rows))
    for i,t in enumerate(ts):
        im=Image.open(io.BytesIO(base64.b64decode(g.evaluate(f'frame({t})').split(',')[1])));im.thumbnail((S,999));o.paste(im,(i%n*S,i//n*int(S*16/9)))
    print('s/frame',(time.time()-t0)/len(ts));o.save(sys.argv[1]);b.close()
