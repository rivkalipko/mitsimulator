"""Actual optional walking preview, dome coffers and Bexley ground.
No forced player state or score changes; scene inspections read-only.
"""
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
    # Observe actual route-color strokes in the real big map canvas.
    p.add_init_script("""(() => {const f=CanvasRenderingContext2D.prototype.stroke;const a=[];window.__routeStroke=a;
      CanvasRenderingContext2D.prototype.stroke=function(...v){if(this.canvas.id==='bigmap'&&this.strokeStyle==='#207b66')a.push(this.lineWidth);return f.apply(this,v)};
    })()""")
    p.goto('http://127.0.0.1:8765/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    # Wait for initial automatic Killian tour award to settle, then mark.
    p.wait_for_function("() => __sim.progress.tour.killian",timeout=35000)
    before=state(p);p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    # Three likely connected nearby routes + far disconnected destination
    # selection. Each remains normal player-facing map mark; stop at one
    # connected and one documented fallback.
    results=[]
    for query,ref in [('Lobby 7','7'),('Great Dome','10'),('Kresge','W16'),('Next House','W71'),('Harvard Bridge',None),('Prudential',None)]:
      try:choose(p,query,ref)
      except Exception as e:log('Map label unavailable '+query+': '+str(e).splitlines()[0]);continue
      route=p.locator('#mapRoute');assert route.is_enabled(),query
      start=time.monotonic();route.click(timeout=30000)
      p.wait_for_function("() => document.querySelector('#mapRoute').getAttribute('aria-pressed')==='true'",timeout=35000)
      ms=round((time.monotonic()-start)*1000);status=p.locator('#mapStatus').inner_text(timeout=20000)
      strokes=p.evaluate('()=>__routeStroke.length')
      results.append({'query':query,'status':status,'strokes':strokes,'wall_ms':ms});log('Actual preview '+str(results[-1]))
      assert state(p)==before,(before,state(p))
      assert p.locator('#mapTravel').is_enabled()
      route.click(timeout=30000)
      assert route.get_attribute('aria-pressed')=='false'
      if any('Approx.' in q['status'] for q in results) and any('No connected mapped walk found' in q['status'] for q in results):break
    log('Route outcomes '+str(results))
    assert any('Approx.' in x['status'] and x['strokes']>0 for x in results),results
    # Explicit clear must reset state; no movement or progress from preview.
    p.locator('#mapClear').click(timeout=30000);assert not p.locator('#mapRoute').is_enabled()
    assert state(p)==before
    # Bexley actual merged terrain mesh/index consistency. Query actual
    # generated raised vertices at representative sample coordinates.
    data=p.evaluate("""async () => {
      const s=__sim,w=s.world,v=JSON.parse(document.getElementById('simulatorLocalRelease').textContent).version;
      const {bexleyLandform}=await import('/js/bexley-landform.mjs?v='+v);
      const tris=bexleyLandform(w.data),pts=tris.flat().filter(p=>p[1]>.45);
      const m=w.group.children.find(o=>o.material===w.lawnMat&&o.geometry.attributes.position.count>1000);
      if(!m)return null;
      const pos=m.geometry.attributes.position, raised=pts.filter((_,i)=>i%Math.max(1,Math.floor(pts.length/8))===0);
      const checks=raised.map(([x,y,z])=>{let found=false;for(let i=0;i<pos.count;i++)if(Math.abs(pos.getX(i)-x)<.001&&Math.abs(pos.getY(i)-(y+.023))<.001&&Math.abs(pos.getZ(i)-z)<.001){found=true;break;}
        return {x,z,raised:y,found,grade:w.groundSurfaceAt(x,z)}});
      return {triangles:tris.length,checks,meshVertices:pos.count};
    }""")
    log('Actual Bexley merged terrain/index samples '+str(data))
    assert data and len(data['checks'])>=5 and all(x['found'] and abs(x['grade']-(x['raised']+.023))<.02 for x in data['checks']),data
    # Actual Lobby7 normal map travel and E, inspect one actual coffer mesh
    # with existing shader, no route or player forced state.
    choose(p,'Lobby 7','7');p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
    p.wait_for_function("() => !document.querySelector('#prompt').hidden && document.querySelector('#promptText').textContent.includes('Enter Lobby 7')",timeout=35000)
    p.keyboard.press('e');p.wait_for_function('() => __sim.inside',timeout=35000)
    dome=p.evaluate("""() => {
      const s=__sim,c=s.corridor.scene,m=c.getObjectByName('Lobby 7 recessed plaster coffers');
      if(!m)return null;
      s.renderer.compile(m,s.camera,c);
      const gl=s.renderer.getContext(),pr=s.renderer.properties.get(m.material).currentProgram?.program,p=m.geometry.attributes.position;
      let minY=Infinity,maxY=-Infinity;for(let i=0;i<p.count;i++){minY=Math.min(minY,p.getY(i));maxY=Math.max(maxY,p.getY(i));}
      return {triangles:p.count/3,colors:m.geometry.attributes.color.count,normals:m.geometry.attributes.normal.count,minY,maxY,linked:!!pr&&gl.getProgramParameter(pr,gl.LINK_STATUS),receiveShadow:m.receiveShadow};
    }""")
    log('Actual Lobby7 coffer mesh '+str(dome));assert dome and dome['triangles']==7904 and dome['linked'] and dome['colors']==dome['normals']==dome['triangles']*3,dome
    log('PASS actual walking preview route, non-mutating map controls, Bexley terrain support and Lobby7 relief mesh shader. Physical visual fidelity not tested.')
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
