"""Diagnostic only: browser-local route failures, no customer identity or external analytics."""
import subprocess, sys, time
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
ROOT='http://127.0.0.1:8765/?safe-graphics=1#map'
def log(s): print(s, flush=True)
def test(browser, both):
    p=browser.new_page(viewport={'width':480,'height':360})
    traffic=[]; nav=[]; errors=[]; retrying=[False]
    p.on('pageerror',lambda err:errors.append(str(err)))
    p.on('framenavigated',lambda frame:nav.append(frame.url) if frame==p.main_frame else None)
    def route(r):
        uri=urlparse(r.request.url)
        if uri.hostname in ('127.0.0.1','localhost'):
            r.continue_(); return
        if uri.hostname=='cdn.jsdelivr.net':
            traffic.append((uri.hostname,uri.path))
            # The primary request is intentionally blocked locally. The manual
            # retry case is observed then left blocked to avoid a redundant boot.
            r.abort(); return
        if uri.hostname=='unpkg.com':
            traffic.append((uri.hostname,uri.path))
            if both: r.abort()
            else: r.continue_()
            return
        # No analytics, no third-party fonts, no other network traffic.
        r.abort()
    p.route('**/*',route)
    p.goto(ROOT,wait_until='domcontentloaded',timeout=30000)
    p.wait_for_url('**/*alternate-cdn=1*',timeout=30000)
    assert parse_qs(urlparse(p.url).query)['safe-graphics']==['1']
    assert urlparse(p.url).fragment=='map'
    if both:
        p.locator('#loadRetry').wait_for(state='visible',timeout=30000)
        assert 'either library server' in p.locator('#loadText').inner_text()
        assert len(nav)==2,nav
        log('PASS both providers unavailable: one retry then specific diagnostic '+str(nav))
        p.locator('#loadRetry').click(no_wait_after=True,timeout=10000)
        p.wait_for_timeout(2000)
        assert any('alternate-cdn' not in urlparse(u).query and 'safe-graphics=1' in u and urlparse(u).fragment=='map' for u in nav[2:]),nav
        log('PASS explicit Retry returns to primary URL and preserves hash')
    else:
        p.locator('#title').wait_for(state='visible',timeout=100000)
        p.locator('#btnPlay').click(timeout=20000)
        p.locator('#hud').wait_for(state='visible',timeout=20000)
        routes=p.evaluate("() => Array.from(document.querySelectorAll('script[type=importmap]')).map(n=>JSON.parse(n.textContent).imports)")
        assert len(routes)==1 and all(v.startswith('https://unpkg.com/') for v in routes[0].values()),routes
        actual={path for host,path in traffic if host=='unpkg.com'}
        expected={'/three@0.160.0/build/three.module.js','/three@0.160.0/examples/jsm/objects/Water.js','/postprocessing@6.36.0/build/index.js','/n8ao@1.9.1/dist/N8AO.js'}
        assert expected<=actual,(expected,actual)
        assert len(nav)==2,nav
        log('PASS primary blocked, alternate pinned full graph loaded, title and Play HUD reached '+str(sorted(actual)))
    assert not errors,errors
    p.close()
if __name__=='__main__':
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            test(b,False); test(b,True); b.close()
    finally:
        srv.terminate(); srv.wait(timeout=5)
