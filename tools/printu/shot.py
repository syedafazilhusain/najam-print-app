import sys,base64,time,http.server,threading,functools
from playwright.sync_api import sync_playwright
H=functools.partial(http.server.SimpleHTTPRequestHandler,directory='/home/claude/printu');H.log_message=lambda*a:0
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k):super().__init__(*a,directory='/home/claude/printu',**k)
    def log_message(s,*a):pass
def page(p,film='film'):
    sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Q);threading.Thread(target=sv.serve_forever,daemon=True).start()
    b=p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);g=b.new_page(viewport={'width':300,'height':300})
    g.on('console',lambda m:print('JS',m.text) if m.type=='error' else None);g.on('pageerror',lambda e:print('ERR',e))
    g.goto(f'http://127.0.0.1:{sv.server_port}/index.html?f={film}');g.wait_for_function('window.ready',timeout=45000);return b,g
if __name__=='__main__':
    with sync_playwright() as p:
        b,g=page(p);open('look.jpg','wb').write(base64.b64decode(g.evaluate('url()').split(',')[1]))
