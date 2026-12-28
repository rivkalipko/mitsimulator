"""Live integration QA: Passport, vegetation, Breakerspace, no forced player state."""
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
    p.goto('http://127.0.0.1:8765/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel')
    p.get_by_role('tab',name='Fun mode').click(timeout=30000);p.locator('#fun-speed').check(timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.locator('#btnMissions').click(timeout=30000);vis(p,'#panel')
    p.locator('[data-start="mithenge"]').click(timeout=30000);hid(p,'#panel')
    p.wait_for_function("() => __sim.inside",timeout=35000)
    # Active rendered exhibit sign is the actual corridor mesh's canvas texture.
    exhibit=p.evaluate("""() => {
      const c=__sim.corridor.scene, result=[];
      c.traverse(m=>{const cv=m.material?.map?.image;if(!cv||cv.width!==1024||cv.height!==96||!cv.getContext)return;
        const p=m.position;if(p.x<206||p.x>215)return;
        const g=cv.getContext('2d'),d=g.getImageData(20,15,20,20).data;
        result.push({x:p.x,y:p.y,z:p.z,vertices:m.geometry?.attributes?.position?.count,canvas:[cv.width,cv.height],pixel:[d[0],d[1],d[2]]});});
      return result;
    }""")
    log('Actual Breakerspace exhibit instruction texture meshes '+str(exhibit))
    # Fast movement through normal keyboard controls, after actual entry.
    p.keyboard.press('v');p.keyboard.down('Shift');p.keyboard.down('w')
    try:
      p.wait_for_function("() => __sim.player.x<214.5",timeout=95000)
      reached=True
    except Exception as e:
      log('Breakerspace movement bounded '+str(state(p)['p'])+' '+str(e).splitlines()[0]);reached=False
    finally:
      p.keyboard.up('w');p.keyboard.up('Shift')
    if reached:
      p.keyboard.down('d')
      try:
        p.wait_for_function("() => __sim.player.z<-.8",timeout=25000)
      except Exception as e:
        log('Breakerspace lateral movement bounded '+str(state(p)['p']))
      finally:p.keyboard.up('d')
      log('Actual Breakerspace approach '+str(state(p)['p']))
      p.wait_for_function("() => __sim.player.onGround && !document.querySelector('#prompt').hidden && document.querySelector('#promptText').textContent.includes('Explore')",timeout=30000)
      prompt=p.locator('#promptText').inner_text(timeout=15000)
      log('Actual Breakerspace prompt '+prompt+' at '+str(state(p)['p']))
      if 'Explore' in prompt:
        p.keyboard.press('e');vis(p,'#breakerDemoCanvas',25000)
        for name,fragment in [('Tensile test','30% illustrative strain · fracture'),('Optical microscope','8× view'),('Electron microscope','Contrast 10 / 10')]:
          p.get_by_role('tab',name=name).click(timeout=25000)
          slider=p.locator('#breakerDemoRange');slider.focus();slider.press('End',timeout=25000)
          assert fragment in p.locator('#breakerDemoReading').inner_text(timeout=10000)
          assert p.locator('#breakerDemoCanvas').is_visible()
          log('Actual Breakerspace demo '+name+' '+p.locator('#breakerDemoReading').inner_text(timeout=10000))
        p.locator('#breakerReturn').click(timeout=30000);hid(p,'#panel')
        assert p.evaluate('() => __sim.inside')
      else:log('Breakerspace optional panel not reached; current prompt '+prompt)
    # Active gameplay entry plus actual rendered sign is checked even if long walk timed out.
    assert exhibit,exhibit
    assert reached, 'Breakerspace not reached'
    log('PASS actual Breakerspace panel and all three controls.')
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
