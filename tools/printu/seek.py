import sys,base64,io
from shot import page;from playwright.sync_api import sync_playwright;from PIL import Image
with sync_playwright() as p:
    b,g=page(p,'seek');im=lambda t:Image.open(io.BytesIO(base64.b64decode(g.evaluate(f"frame({t})").split(',')[1]))).convert('RGBA').crop((0,40,680,580))
    if len(sys.argv)<2:
        o=Image.new('RGB',(2040,1280),'#5B3DF5')
        for i,t in enumerate((.3,1.7,2.8,100.1,100.4,100.7)):x=im(t);o.paste(x,(i%3*680,i//3*640),x)
        o.save('/tmp/seek.png')
    else:
        F=[im(i/15) for i in range(60)];F[0].save('/tmp/seek.webp',save_all=True,append_images=F[1:],duration=67,loop=0,quality=60,method=4,alpha_quality=70);F[0].save('/tmp/seek-still.webp',quality=80)
        F=[im(100+i/20) for i in range(32)];F[0].save('/tmp/found.webp',save_all=True,append_images=F[1:],duration=50,loop=0,quality=60,method=4,alpha_quality=70)
    b.close()
