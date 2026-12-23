import subprocess
from playwright.sync_api import sync_playwright
from PIL import Image
src=open('/tmp/poster.html').read()
old='Line chhodo,<br>phone se print karo!';ad='Jameel Colony, Amravati'
assert src.count(old)==1 and src.count(ad)==1
L={'1_Scan_karo':'Print chahiye?<br>Scan karo!','2_Ek_rupaya':'₹1 me print?<br>Haan, sach me!','3_Ghar_baithe':'Ghar baithe<br>print mangao!'}
with sync_playwright() as p:
    b=p.chromium.launch();g=b.new_page(viewport={'width':794,'height':1123})
    for k,h in L.items():
        open('/tmp/pl.html','w').write(src.replace(old,h).replace(ad,'Jameel Colony').replace('Code dikhao,<br>print le jao','Ghar par<br>print pao' if k[0]=='3' else 'Code dikhao,<br>print le jao').replace('h1{left','h1{font-size:21mm!important;top:14mm!important;left'))
        g.goto('file:///tmp/pl.html');g.wait_for_timeout(400);n='Najam_Poster_'+k
        g.pdf(path=n+'.pdf',width='210mm',height='297mm',print_background=True)
        subprocess.run(['pdftoppm','-r','300','-png','-singlefile',n+'.pdf','/tmp/'+n],check=True)
        Image.open('/tmp/'+n+'.png').convert('RGB').save(n+'.jpg',quality=93,dpi=(300,300))
    b.close()
ims=[Image.open(f'Najam_Poster_{k}.jpg').resize((620,877)) for k in L];s=Image.new('RGB',(1900,877),'#999')
for i,m in enumerate(ims):s.paste(m,(i*640,0))
s.save('/tmp/pl.png')
