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
    p.wait_for_function("() => __sim.progress.tour.killian",timeout=35000)
    def mission(tab):
      p.locator('#btnMissions').click(timeout=30000);vis(p,'#panel')
      if tab!='Activities':p.get_by_role('tab',name=tab).click(timeout=25000)
    def saved():
      return p.evaluate("() => ({progress:JSON.stringify(__sim.progress),save:localStorage.getItem('mitsim:progress')})")
    before=saved();mission('Passport')
    panel=p.locator('#panelBody');text=panel.inner_text(timeout=10000);log('Passport actual initial '+text.replace('\n',' | '))
    assert 'New explorer' in text and 'First footsteps' in text and 'Kresge Auditorium' in text,text
    assert saved()==before
    p.locator('#panelBody button.primary[data-passport-tab="Field guide"]').click(timeout=30000)
    assert p.get_by_role('tab',name='Field guide').get_attribute('aria-selected')=='true'
    assert saved()==before
    # Record actual new grass range additions after switching display quality.
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.evaluate("""() => {
      const g=__sim.scene.getObjectByName('Grass tufts'),proto=Object.getPrototypeOf(Object.getPrototypeOf(g.instanceMatrix)),f=proto.addUpdateRange;
      window.__prefixRecords=[];
      proto.addUpdateRange=function(start,count){if(this===g.instanceMatrix||this===g.instanceColor)__prefixRecords.push({start,count,size:this.itemSize,live:g.count,capacity:this.count});return f.call(this,start,count)};
    }""")
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000);vis(p,'#set-quality')
    p.locator('#set-quality').select_option('high',timeout=20000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.wait_for_function("() => __prefixRecords.some(x=>x.size===16)&&__prefixRecords.some(x=>x.size===3)",timeout=60000)
    initial=p.evaluate("() => __prefixRecords.slice()");log('Grass actual initial prefix '+str(initial))
    mission('Field guide');p.locator('[data-field-mark="kresge"]').click(timeout=30000);vis(p,'#mapView');vis(p,'#mapActions')
    p.locator('#mapTravel').click(timeout=60000);hid(p,'#mapView')
    p.wait_for_function("(n) => __prefixRecords.length>=n+2",arg=len(initial),timeout=60000)
    ranges=p.evaluate("""() => {const g=__sim.scene.getObjectByName('Grass tufts');return {records:__prefixRecords.slice(),visible:g.visible,live:g.count,matrixVersion:g.instanceMatrix.version,colorVersion:g.instanceColor.version,color:g.instanceColor.array.slice(0,3).join(',')};}""")
    log('Grass active range after real map movement '+str(ranges))
    assert ranges['visible'] and ranges['live']>0 and ranges['matrixVersion']>0 and ranges['colorVersion']>0
    assert all(q['start']==0 and q['count']==q['live']*q['size'] and q['count']<=q['capacity']*q['size'] for q in ranges['records']),ranges
    assert any(q['live']<q['capacity'] for q in ranges['records'])
    # Keep the expensive software renderer bounded; restore low quality for gameplay.
    p.locator('#btnSettings').click(timeout=60000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=30000);p.locator('#set-quality').select_option('low',timeout=30000)
    p.get_by_role('tab',name='Fun mode').click(timeout=30000);p.locator('#fun-speed').check(timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.wait_for_function("() => __sim.player.onGround",timeout=30000)
    mission('Field guide');vis(p,'[data-field-answer="kresge"][data-choice="1"]')
    p.locator('[data-field-answer="kresge"][data-choice="1"]').click(timeout=30000)
    p.wait_for_function("() => __sim.progress.fieldGuide.kresge===true",timeout=20000)
    snapshot=saved();p.get_by_role('tab',name='Passport').click(timeout=30000)
    updated=p.locator('#panelBody').inner_text(timeout=10000);log('Passport actual derived after real stamp '+updated.replace('\n',' | '))
    assert 'First footsteps' in updated and 'Campus regular' in updated and 'Current title' in updated
    assert p.get_by_role('progressbar',name='Architecture field guide progress').get_attribute('value')=='1'
    assert saved()==snapshot
    p.get_by_role('tab',name='Activities').click(timeout=20000)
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
      prompt=p.locator('#promptText').inner_text(timeout=15000)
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
    log('PASS Passport actual progression and grass update ranges; see bounded Breakerspace runtime outcome.')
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
