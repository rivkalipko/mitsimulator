"""Diagnostic only: real photo capture and explicit local PNG download."""
import subprocess,sys,time
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
ROOT='http://127.0.0.1:8765/?safe-graphics=1&debug'
def log(s): print(s,flush=True)
def vis(p,s,t=45000): p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=45000): p.locator(s).wait_for(state='hidden',timeout=t)
def boot(p):
    p.goto(ROOT,wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',100000); p.locator('#btnPlay').click(timeout=30000); vis(p,'#hud'); hid(p,'#loading')
def check(p,mobile):
    downloads=[]; external=[]; errors=[]
    p.on('download',lambda d:downloads.append(d))
    p.on('pageerror',lambda e:errors.append(str(e)))
    def route(r):
        u=urlparse(r.request.url)
        if u.hostname in ('127.0.0.1','localhost','cdn.jsdelivr.net','unpkg.com'):
            if u.hostname not in ('127.0.0.1','localhost'):
                external.append((r.request.method,r.request.url))
            r.continue_()
        elif u.scheme=='blob': r.continue_()
        else: r.abort()
    p.route('**/*',route)
    boot(p)
    if mobile:
        p.locator('#btnSettings').tap(timeout=20000)
        vis(p,'#panel')
        p.get_by_role('button',name='Photo mode',exact=True).tap(timeout=30000)
    else:
        p.keyboard.press('p')
    vis(p,'#photoTools'); hid(p,'#hud'); hid(p,'#photoSave')
    assert not downloads
    before=len(external)
    if mobile: p.locator('#photoCapture').tap(timeout=30000)
    else: p.locator('#photoCapture').click(timeout=30000)
    vis(p,'#photoSave',60000)
    assert not downloads,'capture should not download'
    info=p.evaluate("""async () => {
      const a=document.querySelector('#photoSave'), src=document.querySelector('#gl');
      const blob=await (await fetch(a.href)).blob();
      const b=await createImageBitmap(blob), c=document.createElement('canvas');
      c.width=b.width; c.height=b.height; const ctx=c.getContext('2d'); ctx.drawImage(b,0,0);
      const d=ctx.getImageData(0,0,c.width,c.height).data; let color=new Set(), min=255,max=0;
      for(let i=0;i<d.length;i+=4*11) {
        color.add(d[i]*65536+d[i+1]*256+d[i+2]); const x=(d[i]+d[i+1]+d[i+2])/3;min=Math.min(min,x);max=Math.max(max,x);
      }
      const out={local:a.href.startsWith('blob:'),type:blob.type,bytes:blob.size,w:c.width,h:c.height,canvasW:src.width,canvasH:src.height,colors:color.size,range:max-min};
      b.close();return out;
    }""")
    log('PNG inspection '+str(info))
    assert info['local'] and info['type']=='image/png' and info['bytes']>1000,info
    assert info['w']==info['canvasW'] and info['h']==info['canvasH'] and info['colors']>20 and info['range']>20,info
    assert len(external)==before,external[before:]
    with p.expect_download(timeout=30000) as dl:
        if mobile: p.locator('#photoSave').tap(timeout=30000)
        else: p.locator('#photoSave').click(timeout=30000)
    d=dl.value
    assert d.suggested_filename=='MIT-Simulator.png',d.suggested_filename
    with open(d.path(),'rb') as f: assert f.read(8)==bytes.fromhex('89504e470d0a1a0a')
    assert len(downloads)==1
    log('PASS nonblank local PNG, no auto download/upload, explicit save '+str(mobile))
    if mobile: p.locator('#photoExit').tap(timeout=30000)
    else: p.keyboard.press('p')
    hid(p,'#photoTools'); vis(p,'#hud'); hid(p,'#photoSave')
    assert not errors,errors
    log('PASS exit photo and restore HUD; page errors '+str(errors))
if __name__=='__main__':
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            for mobile in [False,True]:
                c=b.new_context(viewport={'width':480,'height':420},has_touch=mobile,is_mobile=mobile,accept_downloads=True)
                try: check(c.new_page(),mobile)
                finally: c.close()
            b.close()
    finally:
        srv.terminate(); srv.wait(timeout=5)
