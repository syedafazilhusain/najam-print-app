import base64,io
from shot import page;from playwright.sync_api import sync_playwright;from PIL import Image
with sync_playwright() as p:
    b,g=page(p,'film7');Image.open(io.BytesIO(base64.b64decode(g.evaluate('poster()').split(',')[1]))).convert('RGB').save('Najam_App_Info.jpg',quality=94,dpi=(300,300));b.close()
