import sys,base64,io
from shot import page;from playwright.sync_api import sync_playwright;from PIL import Image
full=len(sys.argv)>1
with sync_playwright() as p:
    b,g=page(p,'shut');im=lambda n,t:Image.open(io.BytesIO(base64.b64decode(g.evaluate(f"frame('{n}',{t})").split(',')[1]))).convert('RGBA')
    if not full:
        o=Image.new('RGB',(1680,1120),'#1C1548')
        for j,(n,ts) in enumerate((('sleep',(0,1.2,2.6)),('chai',(.2,1.8,3.3)))):
            for i,t in enumerate(ts):x=im(n,t);o.paste(x,(i*560,j*560),x)
        o.save('/tmp/shut.png')
    else:
        for n in('sleep','chai'):
            F=[im(n,i/15) for i in range(60)];F[0].save(f'/tmp/{n}.webp',save_all=True,append_images=F[1:],duration=67,loop=0,quality=62,method=4,alpha_quality=70);F[0].save(f'/tmp/{n}-still.webp',quality=80)
    b.close()
