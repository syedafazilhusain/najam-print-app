import base64,io
from shot import page;from playwright.sync_api import sync_playwright;from PIL import Image,ImageDraw
with sync_playwright() as p:
    b,g=page(p,'film8');o=Image.new('RGB',(1320,640),'#fff')
    for i,k in enumerate('abc'):
        m=Image.open(io.BytesIO(base64.b64decode(g.evaluate(f"dp('{k}')").split(',')[1]))).convert('RGB');m.save(f'dp_{k}.png')
        for z,x,y in((400,20+i*440,10),(110,60+i*440,450),(40,200+i*440,485)):
            M=Image.new('L',(z*4,z*4),0);ImageDraw.Draw(M).ellipse((0,0,z*4,z*4),fill=255);o.paste(m.resize((z,z),Image.LANCZOS),(x,y),M.resize((z,z),Image.LANCZOS))
    o.save('/tmp/dp.png');b.close()
