import sys,base64,io
from shot import page;from playwright.sync_api import sync_playwright;from PIL import Image
with sync_playwright() as p:
    b,g=page(p,'walk');im=lambda n,t:Image.open(io.BytesIO(base64.b64decode(g.evaluate(f"frame('{n}',{t})").split(',')[1]))).convert('RGBA')
    if len(sys.argv)<2:
        o=Image.new('RGB',(6*320,4*300),'#3B3470')
        for j,n in enumerate(('night','day')):
            for i,t in enumerate((.9,1.5,2.2,2.6,3.0,3.5,4.0,4.5,5.0,5.5,6.2,6.8)):x=im(n,t);x.thumbnail((320,300));o.paste(x,(i%6*320,(j*2+i//6)*300),x)
        o.save('/tmp/walk.png')
    else:
        N=92
        for n in('night','day'):
            F=[im(n,i*7.6/N).resize((540,504),Image.LANCZOS) for i in range(N)];F[0].save(f'/tmp/walk-{n}.webp',save_all=True,append_images=F[1:],duration=83,loop=0,quality=52,method=5,alpha_quality=60);im(n,3.6 if n=='night' else 4.7).resize((540,504)).save(f'/tmp/walk-{n}-still.webp',quality=80)
    b.close()
