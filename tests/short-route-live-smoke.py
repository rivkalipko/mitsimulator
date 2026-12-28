"""Live route regression QA: paths, map preview and real timed lock, no forced player state."""
import subprocess,sys,time,math
from playwright.sync_api import sync_playwright
def log(s):print(s,flush=True)
def vis(p,s,t=45000):p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=45000):p.locator(s).wait_for(state='hidden',timeout=t)
def state(p):return p.evaluate("() => {const q=__sim.player;return {p:[q.x,q.y,q.z],best:JSON.stringify(__sim.progress.best),tour:JSON.stringify(__sim.progress.tour),ach:JSON.stringify(__sim.progress.ach),run:__sim.run?.kind??null};}")
def choose(p,query,ref=None):
    p.locator('#mapSearch').fill(query,timeout=20000);vis(p,'#mapResults')
    loc=p.locator('#mapResults [role=option]')
    if ref:loc=loc.filter(has=p.get_by_text(ref,exact=True))
    loc.first.click(timeout=30000);vis(p,'#mapActions')
def run(p):
    p.add_init_script("""(() => {const f=CanvasRenderingContext2D.prototype.stroke;window.__routeStroke=[];
      CanvasRenderingContext2D.prototype.stroke=function(...v){if(this.canvas.id==='bigmap'&&this.strokeStyle==='#207b66')__routeStroke.push(this.lineWidth);return f.apply(this,v)};
    })()""")
    p.goto('http://127.0.0.1:8765/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    p.wait_for_function("() => __sim.progress.tour.killian",timeout=35000)
    before=state(p);p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    results=[]
    for query,ref in [('Lobby 7','7'),('Great Dome','10')]:
      choose(p,query,ref);route=p.locator('#mapRoute');assert route.is_enabled()
      n=p.evaluate('()=>__routeStroke.length');start=time.monotonic();route.click(timeout=30000)
      p.wait_for_function("() => document.querySelector('#mapRoute').getAttribute('aria-pressed')==='true'",timeout=35000)
      ms=round((time.monotonic()-start)*1000);status=p.locator('#mapStatus').inner_text(timeout=20000)
      strokes=p.evaluate('()=>__routeStroke.length')-n
      results.append({'query':query,'status':status,'strokes':strokes,'wall_ms':ms});log('Actual preview '+str(results[-1]))
      assert state(p)==before;assert p.locator('#mapTravel').is_enabled()
      route.click(timeout=30000);assert route.get_attribute('aria-pressed')=='false'
    log('Route outcomes '+str(results))
    p.locator('#mapClear').click(timeout=30000);assert not p.locator('#mapRoute').is_enabled();assert state(p)==before
    # Timed run lock from actual Activities UI. Marking still allowed.
    p.locator('#mapClose').click(timeout=30000);hid(p,'#mapView')
    p.locator('#btnMissions').click(timeout=30000);vis(p,'#panel')
    p.locator('[data-start="food"]').click(timeout=30000);vis(p,'#tracker')
    assert state(p)['run']=='food',state(p)
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView');choose(p,'Great Dome','10')
    assert not p.locator('#mapRoute').is_enabled() and not p.locator('#mapTravel').is_enabled()
    assert state(p)['run']=='food'
    log('Actual food timed run route/travel lock '+str(p.locator('#mapStatus').inner_text(timeout=10000)))
    p.locator('#mapClose').click(timeout=30000);hid(p,'#mapView')
    p.locator('#tQuit').click(timeout=30000)
    assert state(p)['run'] is None,state(p)
    log('PASS actual timed run quit and map lock verified.')
if __name__=='__main__':
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            p=b.new_page(viewport={'width':480,'height':360})
            errors=[];shader=[]
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.on('console',lambda m:shader.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
            try:run(p);assert not errors and not shader,(errors,shader)
            finally:log('Page errors '+str(errors)+' shader errors '+str(shader));b.close()
    finally:srv.terminate();srv.wait(timeout=5)
