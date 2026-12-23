import base64,io
from shot import page;from playwright.sync_api import sync_playwright;from PIL import Image
with sync_playwright() as p:
    b,g=page(p,'film9');m=Image.open(io.BytesIO(base64.b64decode(g.evaluate('thumb()').split(',')[1]))).convert('RGB');m.save('Kagzu_01_Thumbnail.jpg',quality=94);b.close()
o=Image.new('RGB',(1000,800),'#111');o.paste(m.resize((450,800)),(0,0));o.paste(m.crop((0,240,1080,1680)).resize((360,480)),(480,0));o.paste(m.crop((0,240,1080,1680)).resize((120,160)),(860,0));o.save('/tmp/th.png')
