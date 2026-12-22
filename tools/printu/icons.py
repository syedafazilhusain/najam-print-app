import base64,io,os
from shot import page;from playwright.sync_api import sync_playwright;from PIL import Image
D='/home/claude/najam-print-app/tools/android/pics';os.makedirs(D,exist_ok=True);o=Image.new('RGB',(5*200,200))
with sync_playwright() as p:
    b,g=page(p,'walk')
    for i,(n,c) in enumerate((('ok','#4CD38A'),('sorry','#FFB0C8'),('hi','#5B3DF5'),('wait','#FFC21A'),('cool','#5CC2FF'))):
        m=Image.open(io.BytesIO(base64.b64decode(g.evaluate(f"icon('{n}','{c}')").split(',')[1]))).convert('RGB').resize((256,256),Image.LANCZOS);m.save(f'{D}/printu_{n}.webp',quality=88);m.save(f'/home/claude/najam-print-app/public/art/n-{n}.png');o.paste(m.resize((200,200)),(i*200,0))
    b.close()
o.save('/tmp/ic.png')
