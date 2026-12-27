"""Inspect real outdoor pavers and corridor case via actual gameplay and renderer.
Debug-only camera/compile probes do not mutate gameplay or progress.
"""
import subprocess,sys,time
from playwright.sync_api import sync_playwright
def log(s):print(s,flush=True)
def vis(p,s,t=45000):p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=45000):p.locator(s).wait_for(state='hidden',timeout=t)
def run(p):
    p.goto('http://127.0.0.1:8765/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',100000);start=time.monotonic()
    p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    log('Software-browser wall time Play to HUD '+str(round(time.monotonic()-start,2))+'s (not FPS)')
    # Inspect actual mapped mesh using exact ground-texture material identity,
    # normal/albedo texture pixel variety, actual UVs and shader link.
    pavement=p.evaluate("""() => {
      const s=__sim,w=s.world,t=w.groundTex.hockfieldPavers;
      const m=w.group.children.find(o=>o.isMesh&&o.material.map===t.map&&o.material.normalMap===t.normalMap);
      if(!m) return null;
      m.geometry.computeBoundingBox();
      const box=m.geometry.boundingBox;
      const variety=im=>{const arr=im.getContext('2d').getImageData(0,0,im.width,im.height).data;
        const colors=new Set();for(let i=0;i<arr.length;i+=16)colors.add([arr[i],arr[i+1],arr[i+2]].join(','));return colors.size};
      s.renderer.compile(m,s.camera,s.scene);
      const pr=s.renderer.properties.get(m.material).currentProgram?.program, gl=s.renderer.getContext();
      const linked=!!pr&&gl.getProgramParameter(pr,gl.LINK_STATUS);
      return {size:t.size,positions:m.geometry.attributes.position.count,uvs:m.geometry.attributes.uv.count,
       bounds:[box.min.x,box.min.z,box.max.x,box.max.z],albedo:[t.map.image.width,t.map.image.height,variety(t.map.image)],
       normal:[t.normalMap.image.width,t.normalMap.image.height,variety(t.normalMap.image)],
       linked, mapUniform:linked&&gl.getUniformLocation(pr,'map')!==null,normalUniform:linked&&gl.getUniformLocation(pr,'normalMap')!==null,
       wet:w.wetMaterials.some(x=>x.material===m.material)};
    }""")
    log('Actual Hockfield mesh and material '+str(pavement))
    assert pavement and pavement['size']==3.048 and pavement['positions']>0 and pavement['uvs']==pavement['positions'],pavement
    assert pavement['albedo'][2]>5 and pavement['normal'][2]>2 and pavement['linked'] and pavement['mapUniform'] and pavement['normalUniform'] and pavement['wet'],pavement
    # Mark and travel to a real mapped named destination adjacent to Hockfield.
    # Building 32 Stata is guaranteed in the campus directory. No direct
    # destination injection or invented Hockfield map alias.
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    p.locator('#mapSearch').fill('32',timeout=20000);vis(p,'#mapResults')
    p.locator('#mapResults [role=option]').filter(has=p.get_by_text('32',exact=True)).first.click(timeout=30000)
    p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
    log('Actual Stata map travel near Hockfield '+str(p.evaluate("() => ({x:__sim.player.x,z:__sim.player.z,ref:__sim.world.distToRef('32',__sim.player.x,__sim.player.z)})")))
    # Real Lobby7 map travel and E enters the actual modeled corridor.
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    p.locator('#mapSearch').fill('Lobby 7',timeout=20000);vis(p,'#mapResults')
    p.locator('#mapResults [role=option]').filter(has=p.get_by_text('7',exact=True)).first.click(timeout=30000)
    p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
    p.wait_for_function("() => !document.querySelector('#prompt').hidden && document.querySelector('#promptText').textContent.includes('Enter Lobby 7')",timeout=35000)
    p.keyboard.press('e');p.wait_for_function("() => __sim.inside===true",timeout=35000)
    # Sample actual scene mesh textures against deterministic drawing code
    # (same labels and source art function); no OCR or claim of photorealism.
    case=p.evaluate("""async () => {
      const s=__sim, scene=s.corridor.scene, v=JSON.parse(document.getElementById('simulatorLocalRelease').textContent).version;
      const d=await import('/js/breaker-exhibit.mjs?v='+v);
      const candidates=scene.children.filter(o=>o.isMesh&&o.position.x>=206&&o.position.x<=215&&o.position.z<0&&o.material.map?.image);
      const panel=candidates.filter(o=>o.material.map.image.width===640&&o.material.map.image.height===384);
      const headers=candidates.filter(o=>o.material.map.image.width===1536&&o.material.map.image.height===128);
      const same=(im,draw)=>{const canvas=document.createElement('canvas');canvas.width=im.width;canvas.height=im.height;
        const g=canvas.getContext('2d');draw(g,canvas.width,canvas.height);
        const a=g.getImageData(0,0,canvas.width,canvas.height).data,b=im.getContext('2d').getImageData(0,0,im.width,im.height).data;
        let err=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i])err++;return err===0;};
      const labels=d.breakerStations(...d.BREAKERSPACE_CASE).map(st=>({
        label:st.label,subtitle:st.subtitle,matched:panel.some(o=>Math.abs(o.position.x-st.x)<.001&&same(o.material.map.image,(g,w,h)=>d.drawBreakerPanel(g,w,h,st)))
      }));
      const header=headers.some(o=>same(o.material.map.image,d.drawBreakerHeader));
      // A diagnostic camera (not player movement or visit credit) points at
      // the actual case. Explicitly compile the existing mesh/material.
      s.shotCam(210.5,1.8,.7,210.5,2.15,-2.32);
      return {panels:panel.length,headers:headers.length,labels,header,glass:candidates.length,
        positions:panel.map(o=>[o.position.x,o.position.y,o.position.z])};
    }""")
    log('Actual Breakerspace exhibit textures and geometry '+str(case))
    assert case['panels']==3 and case['headers']==1 and case['header'] and all(x['matched'] for x in case['labels']),case
    p.wait_for_function("() => Math.abs(__sim.camera.position.x-210.5)<.05",timeout=35000)
    link=p.evaluate("""() => {
      const s=__sim,c=s.corridor.scene,gl=s.renderer.getContext();
      const panels=c.children.filter(o=>o.isMesh&&o.position.x>=206&&o.position.x<=215&&o.position.z<0&&[640,1536].includes(o.material.map?.image?.width));
      for(const o of panels)s.renderer.compile(o,s.camera,c);
      return panels.map(o=>{const pr=s.renderer.properties.get(o.material).currentProgram?.program;
        return !!pr&&gl.getProgramParameter(pr,gl.LINK_STATUS)&&gl.getUniformLocation(pr,'map')!==null});
    }""")
    log('Actual exhibit mesh GLSL links '+str(link))
    assert len(link)==4 and all(link),link
    log('PASS real ground material/mesh, nearby outdoor travel and actual Lobby7 enter; rendered diagnostic view of actual Breakerspace panels, original player not teleported inside.')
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
            try:run(p);assert not pageerr and not shadererr,(pageerr,shadererr)
            finally:log('Page errors '+str(pageerr)+' shader errors '+str(shadererr));b.close()
    finally:srv.terminate();srv.wait(timeout=5)
