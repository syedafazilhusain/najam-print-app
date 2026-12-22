import base64,json,subprocess,os
from shot import page;from playwright.sync_api import sync_playwright;from PIL import Image;import io
R='/home/claude/najam-print-app';b64=lambda f:base64.b64encode(open(f,'rb').read()).decode()
env=dict(os.environ,PATH='/home/claude/n24/node_modules/node/bin:'+os.environ['PATH'])
svg=subprocess.run(['node','-e',"require('qrcode').toString('https://najamprint.github.io/',{type:'svg',errorCorrectionLevel:'Q',margin:0,color:{dark:'#15132B',light:'#FFFFFF'}}).then(s=>console.log(s))"],cwd=R,env=env,capture_output=True,text=True).stdout
with sync_playwright() as p:
    b,g=page(p,'poster');d=json.loads(g.evaluate('frame()'));b.close()
    im=Image.open(io.BytesIO(base64.b64decode(d['img'].split(',')[1])));bb=im.getbbox();print('edge',d['y'],bb,im.size)
    im=im.crop(bb);im.save('/tmp/peek.png');edge=(d['y']-bb[1])/im.height
    w=112;h=w*im.height/im.width # mm
    top=126 # top of the QR card, mm
    f=''.join(f"@font-face{{font-family:P;font-weight:{w_};src:url(data:font/ttf;base64,{b64('f/Poppins-'+n+'.ttf')})}}" for n,w_ in(('Bold',700),('Medium',500)) if os.path.exists('f/Poppins-'+n+'.ttf'))
    html=f'''<meta charset=utf-8><style>{f}@page{{size:210mm 297mm;margin:0}}*{{box-sizing:border-box;margin:0}}body{{width:210mm;height:297mm;background:#fff;font-family:P;font-weight:700;color:#15132B;-webkit-print-color-adjust:exact}}
.b{{position:absolute;inset:7mm;border-radius:9mm;background:#5B3DF5;overflow:hidden}}.a{{position:absolute}}
h1{{left:0;right:0;top:15mm;text-align:center;color:#fff;font-size:18mm;line-height:1.08;letter-spacing:-.6mm}}
.card{{left:52mm;top:{top}mm;width:106mm;height:106mm;border-radius:7mm;background:#fff;padding:9mm}}.card svg{{width:100%;height:100%;display:block}}
.pr{{left:14mm;top:66mm;width:46mm;height:46mm;border-radius:50%;background:#FFC21A;text-align:center;transform:rotate(-9deg);padding-top:9mm;line-height:1}}
.s{{left:14mm;right:14mm;top:241mm;display:flex;justify-content:space-between;color:#fff;font-size:6.3mm;line-height:1.25}}.s div{{display:flex;gap:3mm;align-items:center}}.s i{{font-style:normal;flex:none;width:11mm;height:11mm;border-radius:50%;background:#FFC21A;color:#15132B;display:grid;place-items:center;font-size:6.6mm}}
.f{{left:7mm;right:7mm;bottom:7mm;height:30mm;border-radius:0 0 9mm 9mm;background:#FFC21A;display:flex;align-items:center;gap:5mm;padding:0 8mm}}.f img{{width:17mm;border-radius:4mm}}</style>
<div class=b></div><h1 class=a>Line chhodo,<br>phone se print karo!</h1>
<div class="a pr"><div style="font-size:3.9mm">A4 black &amp; white</div><div style="font-size:18mm;letter-spacing:-.6mm;margin:.6mm 0 1mm">₹1</div><div style="font-size:3.7mm">28 February tak</div></div>
<div class="a card">{svg}</div><img class=a style="width:{w}mm;left:{(210-w)/2}mm;top:{top-h*edge}mm" src="data:image/png;base64,{b64('/tmp/peek.png')}">
<div class="a s"><div><i>1</i><span>QR scan<br>karo</span></div><div><i>2</i><span>File<br>bhejo</span></div><div><i>3</i><span>Code dikhao,<br>print le jao</span></div></div>
<div class="a f"><img src="data:image/png;base64,{b64(R+'/public/icons/customer-ios.png')}"><div style="flex:1"><div style="font-size:8mm;line-height:1.1">najamprint.github.io</div><div style="font-size:4mm;font-weight:500;margin-top:1mm;white-space:nowrap">Najam Cyber Cafe &amp; Xerox, Jameel Colony, Amravati</div></div><div style="text-align:right;font-size:4mm;line-height:1.4;white-space:nowrap">Android aur iPhone<br>Roz 10 AM se 11:30 PM</div></div>'''
    open('/tmp/poster.html','w').write(html)
    b=p.chromium.launch();g=b.new_page(viewport={'width':794,'height':1123});g.goto('file:///tmp/poster.html');g.wait_for_timeout(500)
    g.pdf(path='Najam_QR_Poster_A4.pdf',width='210mm',height='297mm',print_background=True);b.close()
subprocess.run('pdfinfo Najam_QR_Poster_A4.pdf | grep -E "Pages|size"; pdftoppm -r 110 -png -singlefile Najam_QR_Poster_A4.pdf /tmp/poster',shell=True)
