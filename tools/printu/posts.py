import sys,base64
from shot import page;from playwright.sync_api import sync_playwright;from PIL import Image
N=['1_Koi_aa_raha_hai','2_Sirf_aankhein','3_Itni_line','4_Main_hu_Printu','5_Kal','6_Aa_gaya']
import os;os.makedirs('posts',exist_ok=True)
with sync_playwright() as p:
    b,g=page(p,'post')
    for i in([int(x) for x in sys.argv[1].split(',')] if len(sys.argv)>1 else range(6)):open(f'posts/Printu_Post_{N[i]}.png','wb').write(base64.b64decode(g.evaluate(f'frame({i})').split(',')[1]))
    b.close()
o=Image.new('RGB',(1620,1350))
for i,n in enumerate(N):
    f=f'posts/Printu_Post_{n}.png'
    if os.path.exists(f):o.paste(Image.open(f).convert('RGB').resize((540,675)),(i%3*540,i//3*675))
o.save('/tmp/posts.png')
