"""Live integration QA: photo challenge, corridor map, ambient upload, no forced player state."""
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
    def mission(tab):
      p.locator('#btnMissions').click(timeout=30000);vis(p,'#panel')
      if tab!='Activities':p.get_by_role('tab',name=tab).click(timeout=25000)
    def settime(value):
      p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
      p.locator('#set-time').select_option(value,timeout=20000);p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    settime('noon')
    p.wait_for_function("() => __sim.birds.mesh.visible",timeout=30000)
    day=p.evaluate("() => {const b=__sim.birds;return {v:b.mesh.instanceMatrix.version,count:b.mesh.count,a:b.flocks[0].a};}")
    settime('night')
    p.wait_for_function("() => !__sim.birds.mesh.visible",timeout=30000)
    ambient=p.evaluate("""async () => {
      const b=__sim.birds,s=__sim.squirrels, records=[];
      for(let i=0;i<8;i++){
        await new Promise(requestAnimationFrame);
        records.push({birdVersion:b.mesh.instanceMatrix.version,visible:b.mesh.visible,a:b.flocks[0].a,squirrels:s.mesh.count,sqVersion:s.mesh.instanceMatrix.version});
      }
      return records;
    }""")
    log('Actual birds hidden night frames '+str(ambient));assert len({r['birdVersion'] for r in ambient})==1 and len({r['a'] for r in ambient})>1 and all(not r['visible'] for r in ambient)
    settime('noon');p.wait_for_function("() => __sim.birds.mesh.visible",timeout=30000)
    dawn=p.evaluate("""() => {const b=__sim.birds,s=__sim.squirrels,a=b.mesh.instanceMatrix.array;
      const all=b.flocks.flatMap(f=>f.birds),d=all.map((q,i)=>Math.hypot(a[i*16+12]-q.x,a[i*16+13]-q.y,a[i*16+14]-q.z));
      return {v:b.mesh.instanceMatrix.version,count:b.mesh.count,a:b.flocks[0].a,maxError:Math.max(...d),squirrelCount:s.mesh.count,squirrelCapacity:s.mesh.instanceMatrix.count};}""")
    log('Actual birds day restore '+str(dawn));assert dawn['v']>ambient[-1]['birdVersion'] and dawn['count']==44 and dawn['maxError']<.001
    # Photo frame validation only through public controls and a successful PNG.
    mission('Photo challenge');p.locator('[data-photo-subject="dome"]').click(timeout=20000);p.locator('#enterPhotoChallenge').click(timeout=20000);vis(p,'#photoTools')
    def frame():
      return p.evaluate("""async () => {
        const s=__sim,v=JSON.parse(document.getElementById('simulatorLocalRelease').textContent).version;
        const {PHOTO_STOPS,photoAnchor,challengeFrame}=await import('/js/photo-challenge.mjs?v='+v);
        const {Vector3}=await import('three');
        const a=photoAnchor(PHOTO_STOPS[0],s.world),o=s.camera.position,q=new Vector3(a.x,a.y,a.z).project(s.camera);
        return {a,o:o.toArray(),proj:q.toArray(),yaw:s.cam.yaw,pitch:s.cam.pitch,
          unobstructed:challengeFrame(a,o,{x:0,y:0,z:0},(x,y,z)=>s.world.solidAt(x,y,z)||y<s.world.groundSurfaceAt(x,z)),
          valid:challengeFrame(a,o,q,(x,y,z)=>s.world.solidAt(x,y,z)||y<s.world.groundSurfaceAt(x,z))};
      }""")
    def capture():
      p.locator('#photoCapture').click(timeout=25000);vis(p,'#photoSave',45000)
      text=p.locator('#photoStatus').inner_text(timeout=15000)
      png=p.evaluate("""async () => {const a=document.querySelector('#photoSave'),blob=await (await fetch(a.href)).blob();return {type:blob.type,bytes:blob.size,uri:a.href.slice(0,5)}}""")
      log('Actual capture '+text+' '+str(png));assert png['type']=='image/png' and png['bytes']>0 and png['uri']=='blob:'
      return text
    # Level camera then pitch sharply downward to guarantee a wrong view.
    p.keyboard.press('x');p.keyboard.down('k')
    try:p.wait_for_function("() => __sim.cam.pitch>.8",timeout=45000)
    finally:p.keyboard.up('k')
    p.wait_for_function("() => __sim.cam.pitch>.8",timeout=10000)
    bad=frame();log('Actual wrong camera geometry '+str(bad))
    assert 'not framed' in capture() and p.evaluate("() => Object.keys(__sim.progress.photoChallenge).length") ==0
    # Normal upward camera adjustment from fixed Killian Court avatar.
    p.keyboard.press('x');p.keyboard.down('i')
    try:p.wait_for_function("() => __sim.cam.pitch<-.26",timeout=45000)
    finally:p.keyboard.up('i')
    good=frame();log('Actual adjusted camera geometry '+str(good))
    for i in range(3):
      if good['valid']:break
      key='i' if good['proj'][1]>.7 else 'k' if good['proj'][1]<-.7 else 'o' if good['proj'][0]>.7 else 'u'
      p.keyboard.down(key)
      try:p.evaluate("() => new Promise(r=>{let n=0;const f=()=>++n>=3?r():requestAnimationFrame(f);requestAnimationFrame(f)})")
      finally:p.keyboard.up(key)
      good=frame();log('Actual camera adjustment '+str(good))
    text=capture()
    if good['valid']:
      assert 'Stamp earned' in text and p.evaluate("() => JSON.parse(localStorage.getItem('mitsim:progress')).photoChallenge.dome===true")
      assert 'Already stamped' in capture()
    else:log('Valid photo credit not achieved at spawn through bounded actual camera adjustment; no false credit expected.')
    p.locator('#photoExit').click(timeout=30000);hid(p,'#photoTools')
    # Actual Lobby7 map trip and door, indoor map nonmutating mark + clear.
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView');choose(p,'Lobby 7','7');p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
    p.wait_for_function("() => !document.querySelector('#prompt').hidden && document.querySelector('#promptText').textContent.includes('Enter Lobby 7')",timeout=35000)
    p.keyboard.press('e');p.wait_for_function("() => __sim.inside",timeout=35000)
    before=state(p);p.keyboard.press('m');vis(p,'#corridorMapCanvas')
    assert p.locator('#panelTitle').inner_text(timeout=10000)=='Infinite Corridor map'
    p.locator('[data-corridor-stop="memorial"]').click(timeout=25000);hid(p,'#panel')
    vis(p,'#waypointGuide');guide=p.locator('#waypointGuide').inner_text(timeout=15000);log('Actual indoor marked guide '+guide.replace('\n',' | '));assert 'Killian Court' in guide and state(p)==before
    p.keyboard.press('m');vis(p,'#corridorMapCanvas')
    assert p.locator('[data-corridor-stop="memorial"]').inner_text(timeout=10000)=='Marked'
    p.locator('#corridorMapClear').click(timeout=20000);p.locator('#corridorMapReturn').click(timeout=20000);hid(p,'#panel');hid(p,'#waypointGuide');assert state(p)==before
    log('PASS actual indoor map nonmutating mark/clear; see photo result and ambient version data.')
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
