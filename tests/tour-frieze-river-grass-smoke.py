"""Real gameplay and read-only scene inspection; no progress or location injection."""
import subprocess,sys,time
from playwright.sync_api import sync_playwright
def log(s):print(s,flush=True)
def vis(p,s,t=45000):p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=45000):p.locator(s).wait_for(state='hidden',timeout=t)
def panel(p,opts):
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel')
    p.get_by_role('tab',name='Display').click(timeout=30000)
    for id,value in opts.items():p.locator('#set-'+id).select_option(value,timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
def tour(p):
    p.locator('#btnMissions').click(timeout=30000);vis(p,'#panel')
    p.get_by_role('tab',name='Campus tour').click(timeout=30000)
def progress(p):return p.evaluate('() => ({...__sim.progress.tour})')
def run(p):
    p.goto('http://127.0.0.1:8765/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    p.wait_for_function("() => __sim.progress.tour.killian",timeout=35000)
    tour(p)
    near=p.locator('#panelBody p').filter(has_text='Nearby unfinished stop').first
    log('Nearby unfinished stop UI '+near.inner_text(timeout=20000))
    assert 'direct to approach' in near.inner_text()
    before=progress(p);assert before.get('killian') and not before.get('corridor'),before
    # The nearest button should only mark and never award a stop.
    near.get_by_role('button').click(timeout=30000);vis(p,'#mapView')
    vis(p,'#mapActions');assert progress(p)==before
    p.locator('#mapClose').click(timeout=30000);hid(p,'#mapView')
    log('PASS optional nearest unfinished approach marks map, no visit credited remotely')
    # Actual grass mesh: switch high using UI, inspect linked program on
    # real instantiated mesh, then restore low before entering corridor.
    panel(p,{'time':'noon','snow':'on','rain':'off','quality':'high'})
    p.wait_for_function("""() => {const s=__sim,g=s.scene.getObjectByName('Grass tufts');return s.settings.quality==='high'&&g.visible&&g.count>0&&s.world.groundSnow.value>.005}""",timeout=60000)
    grass=p.evaluate("""() => {
      const s=__sim,g=s.scene.getObjectByName('Grass tufts'),gl=s.renderer.getContext();
      let programs=[];
      for(const p of s.renderer.info.programs){const pr=p.program;if(!pr||!gl.getProgramParameter(pr,gl.LINK_STATUS))continue;
       const snow=gl.getUniformLocation(pr,'uGroundSnow'),wind=gl.getUniformLocation(pr,'uTime');
       if(snow!==null&&wind!==null)programs.push({snow:gl.getUniform(pr,snow),wind:gl.getUniform(pr,wind)});
      }
      return {count:g.count,visible:g.visible,key:g.material.customProgramCacheKey(),programs,snow:s.world.groundSnow.value};
    }""")
    log('Actual instantiated grass with linked snow+wind GLSL '+str(grass))
    assert grass['count']>0 and 'snow-cover' in grass['key'] and any(x['snow']>0 for x in grass['programs']),grass
    panel(p,{'snow':'off','quality':'low'})
    # Bank is accumulated in one actual mesh. Compare expected coping
    # coordinates from the map and search its vertex stream.
    wall=p.evaluate("""async () => {
      const s=__sim,w=s.world,m=await import('/js/cambridge-seawall.mjs?v='+JSON.parse(document.getElementById('simulatorLocalRelease').textContent).version);
      const p=w.data.W.flatMap(m.seawallPanels).filter(x=>x.kind==='coping');
      const sample=p.filter((_,i)=>i%Math.max(1,Math.floor(p.length/8))===0).map(x=>x.points[0]);
      const candidates=w.group.children.filter(o=>o.isMesh && o.geometry?.attributes?.position && o.material?.vertexColors && Math.abs(o.material.roughness-.9)<1e-6);
      const mesh=candidates.find(o=>{
        const a=o.geometry.attributes.position;
        return sample.every(pt=>{for(let i=0;i<a.count;i++)if(Math.abs(a.getX(i)-pt[0])<.001&&Math.abs(a.getY(i)-pt[1])<.001&&Math.abs(a.getZ(i)-pt[2])<.001)return true;return false;});
      });
      return {coping:p.length,samples:sample.length,actual:!!mesh,vertices:mesh?.geometry.attributes.position.count};
    }""")
    log('Mapped granite coping samples in real bank geometry '+str(wall))
    assert wall['actual'] and wall['samples']>=5,wall
    # Actual map travel and entrance. Ground visit may be credited by
    # walking OR the existing land-level map arrival (no remote marks).
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    p.locator('#mapSearch').fill('Lobby 7',timeout=20000);vis(p,'#mapResults')
    option=p.locator('#mapResults [role=option]').filter(has=p.get_by_text('7',exact=True)).first
    option.click(timeout=30000);vis(p,'#mapActions')
    p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
    p.wait_for_function("() => __sim.progress.tour.lobby7",timeout=35000)
    snap=p.evaluate("() => {const s=__sim,q=s.player;return {p:[q.x,q.y,q.z],grade:s.world.groundSurfaceAt(q.x,q.z),swimming:q.swimming,tour:s.progress.tour}}")
    log('Lobby 7 ground visit '+str(snap))
    assert abs(snap['p'][1]-snap['grade'])<=2 and not snap['swimming'] and not snap['tour'].get('corridor'),snap
    p.keyboard.press('e');p.wait_for_function('() => __sim.inside && __sim.progress.tour.corridor',timeout=35000)
    frieze=p.evaluate("""() => {
      const s=__sim, scene=s.corridor.scene, found=[];
      scene.traverse(o=>{if(!o.isMesh||!o.geometry?.parameters||!o.material?.map?.image)return;
       const {width,height}=o.geometry.parameters, im=o.material.map.image;
       if(Math.abs(height-.63)<.001 && o.material.alphaTest>.3 &&
         Math.abs(o.position.y-14.84)<.001 && im.height===72){
         const context=im.getContext?.('2d');
         const arr=context?.getImageData(0,0,im.width,im.height).data;
         let nonblank=0;if(arr)for(let i=3;i<arr.length;i+=4)if(arr[i]>0)nonblank++;
         found.push({width,height,position:[o.position.x,o.position.y,o.position.z],rotation:o.rotation.y,image:[im.width,im.height],nonblank});
       }});
      return found;
    }""")
    log('Four actual Lobby 7 frieze textured mesh planes '+str(frieze))
    assert len(frieze)==4 and all(x['nonblank']>0 for x in frieze),frieze
    tour(p)
    assert 'Leave the corridor' in p.locator('#panelBody').inner_text(timeout=30000)
    assert not p.locator('[data-tour-mark]:enabled').count()
    log('PASS actual ground arrival and Corridor E visit, frieze mesh/texture and disabled indoor tour marks.')
if __name__=='__main__':
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            p=b.new_page(viewport={'width':480,'height':360})
            pageerr=[];shadererr=[]
            p.on('pageerror',lambda e:pageerr.append(str(e)))
            p.on('console',lambda m:shadererr.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
            try:
                run(p);assert not pageerr and not shadererr,(pageerr,shadererr)
            finally:
                log('Page errors '+str(pageerr)+' shader errors '+str(shadererr));b.close()
    finally:
        srv.terminate();srv.wait(timeout=5)
