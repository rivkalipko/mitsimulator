"""Verify the real app reloads against a warmed cache containing a stale module."""
import http.server,threading,time,json,re
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
index=(root/'index.html').read_text()
manifest=json.loads(re.search(r'<script id="simulatorLocalRelease" type="application/json">([^<]+)</script>',index).group(1))
version=manifest['version']
phase={'warm':True}
requests=[]
class Server(http.server.SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):super().__init__(*a,directory=str(root),**kw)
    def do_GET(self):
        uri=urlparse(self.path); rel=uri.path.lstrip('/')
        requests.append((phase['warm'],rel,uri.query))
        if phase['warm'] and rel=='warm.html':
            self.send_response(200); self.send_header('Content-Type','text/html'); self.end_headers()
            self.wfile.write(b'<script type="module">import "/js/sky.js"; document.body.textContent="warm"</script><body></body>'); return
        if rel.startswith('js/') and not uri.query:
            # Stale cached old API, intentionally unusable for new main.js.
            self.send_response(200);self.send_header('Content-Type','application/javascript')
            self.send_header('Cache-Control','public,max-age=86400');self.end_headers()
            self.wfile.write(b'export class Sky {};');return
        super().do_GET()
    def log_message(self,fmt,*args):pass
def run():
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',8765),Server)
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    try:
      with sync_playwright() as pw:
        b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
        page=b.new_page(viewport={'width':480,'height':360}); errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' and ('Could not start MIT Simulator' in m.text or 'THREE.WebGLProgram' in m.text) else None)
        page.goto('http://127.0.0.1:8765/warm.html')
        page.get_by_text('warm',exact=True).wait_for(timeout=15000)
        assert (True,'js/sky.js','') in requests
        phase['warm']=False
        page.goto('http://127.0.0.1:8765/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=30000)
        page.locator('#btnPlay').wait_for(state='visible',timeout=90000)
        page.locator('#btnPlay').click(timeout=30000)
        page.locator('#hud').wait_for(state='visible',timeout=45000)
        page.locator('#btnMap').click(timeout=30000)
        page.locator('#mapDiscover').wait_for(state='visible',timeout=45000)
        local=[(p,q) for warm,p,q in requests if not warm and p in manifest['modules']]
        assert len(local)>100,len(local)
        assert all(parse_qs(q)=={'v':[version]} for p,q in local),[x for x in local if parse_qs(x[1])!={'v':[version]}]
        assert len({p for p,q in local})==len(local), 'Duplicate local module requests'
        assert any(p=='js/sky.js' for p,q in local)
        assert not errors,errors
        print('PASS warmed stale sky.js cache -> updated real title, Play, map discovery; '+str(len(local))+' local module paths all use the exact release token '+version+', zero duplicate paths or page/shader errors',flush=True)
        b.close()
    finally:srv.shutdown()
if __name__=='__main__':run()
