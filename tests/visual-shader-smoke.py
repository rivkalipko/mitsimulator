"""Diagnostic-only rendering of actual scene shaders and real settings."""
import subprocess,sys,time
from playwright.sync_api import sync_playwright
def vis(p,s,t=45000): p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=45000): p.locator(s).wait_for(state='hidden',timeout=t)
def log(s): print(s,flush=True)
def panel(p,opts):
    p.locator('#btnSettings').click(timeout=30000); vis(p,'#panel')
    p.get_by_role('tab',name='Display').click(timeout=30000)
    for id,value in opts.items():
        p.locator('#set-'+id).select_option(value,timeout=30000)
    p.locator('#panelClose').click(timeout=30000); hid(p,'#panel')
GL="""() => {
 const s=window.__sim, gl=s.renderer.getContext();
 return s.renderer.info.programs.flatMap(p=>{
    const pr=p.program;
    if(!pr||!gl.getProgramParameter(pr,gl.LINK_STATUS))return [];
    const result={};
    for(const key of ['uLateSkylineMix','uLateSkyline','riverRain','riverNight']){
      const u=gl.getUniformLocation(pr,key);
      if(u!==null)result[key]=gl.getUniform(pr,u);
    }
    return Object.keys(result).length?[result]:[];
 });
}"""
def run(p):
    p.goto('http://127.0.0.1:8765/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',100000); p.locator('#btnPlay').click(timeout=30000); vis(p,'#hud'); hid(p,'#loading')
    panel(p,{'time':'noon'})
    p.wait_for_function("() => __sim.gameMinutes===750",timeout=30000)
    mats=p.evaluate("""() => {
      const g=window.__visualSkyline;
      return g?.children.map(o=>({material:o.material?.type,width:o.material?.emissiveMap?.image?.width,hook:String(o.material?.onBeforeCompile).includes('uLateSkyline')})) || [];
    }""")
    log('Actual returned skyline group '+str(mats))
    log('Initial materials '+str(p.evaluate('() => window.__visualInitial')))
    log('Live keys/hooks '+str(p.evaluate("() => window.__visualSkyline.children.map(o=>({key:o.material?.customProgramCacheKey?.(),hook:String(o.material?.onBeforeCompile).slice(0,600),uuid:o.material?.uuid}))")))
    assert sum(1 for m in mats if m.get('width')==512)>0,mats
    p.evaluate("() => __sim.renderer.compile(window.__visualSkyline, __sim.camera, __sim.scene)")
    links=p.evaluate(GL); log('Actual skyline compile linked programs '+str(links))
    sky_linked=any('uLateSkylineMix' in x and 'uLateSkyline' in x for x in links)
    log('Skyline linked? '+str(sky_linked))
    clock="""async () => (await import('/js/skyline-night.mjs')).skylineLateUniform.value"""
    assert p.evaluate(clock)==0
    panel(p,{'time':'night','snow':'off','rain':'on','quality':'medium'})
    p.wait_for_function("() => __sim.gameMinutes===1330 && __sim.settings.quality==='medium' && __sim.world.water?.visible",timeout=60000)
    p.wait_for_function("async () => (await import('/js/skyline-night.mjs')).skylineLateUniform.value>0",timeout=30000)
    log('Night clock value '+str(p.evaluate(clock)))
    p.wait_for_function("() => __sim.world.water.material.uniforms.riverRain.value>0.01",timeout=60000)
    water=p.evaluate("""() => {
      let w=__sim.world.water, m=w.material;
      return {rain:m.uniforms.riverRain.value, shader:m.fragmentShader.includes('riverRainRing'),visible:w.visible,night:m.uniforms.riverNight.value};
    }""")
    log('Actual medium rain water '+str(water))
    assert water['shader'] and water['visible'] and water['rain']>0,water
    p.evaluate("() => __sim.renderer.compile(__sim.world.water,__sim.camera,__sim.scene)")
    links=p.evaluate(GL); log('Actual shader programs '+str(links))
    assert any('riverRain' in x for x in links),links
    assert sky_linked, 'Skyline linked shader uniforms absent'
    log('PASS linked actual skyline and river shader programs plus real settings-driven time/rain')
if __name__=='__main__':
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            p=b.new_page(viewport={'width':480,'height':360})
            pageerr=[]; shadererr=[]
            p.on('pageerror',lambda e:pageerr.append(str(e)))
            p.on('console',lambda m:shadererr.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
            try:
                run(p); assert not pageerr and not shadererr,(pageerr,shadererr)
            finally:
                log('Page errors '+str(pageerr)+' shader errors '+str(shadererr)); b.close()
    finally:
        srv.terminate();srv.wait(timeout=5)
