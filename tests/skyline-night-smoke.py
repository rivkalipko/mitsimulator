"""Diagnostic only: real rendering and time controls; no game state writes."""
import subprocess,sys,time
from playwright.sync_api import sync_playwright
def vis(p,s,t=45000): p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=45000): p.locator(s).wait_for(state='hidden',timeout=t)
def log(s): print(s,flush=True)
GL="""() => {
 const s=window.__sim;
 if(!s?.renderer)return [];
 const gl=s.renderer.getContext();
 return s.renderer.info.programs.flatMap(p=>{
   const pr=p.program;
   if(!pr||!gl.getProgramParameter(pr,gl.LINK_STATUS))return [];
   const mix=gl.getUniformLocation(pr,'uLateSkylineMix'), tex=gl.getUniformLocation(pr,'uLateSkyline');
   if(mix===null||tex===null)return [];
   return [{mix:gl.getUniform(pr,mix),sampler:gl.getUniform(pr,tex),linked:true}];
 });
}"""
def panel(p, value):
    p.locator('#btnSettings').click(timeout=20000); vis(p,'#panel')
    p.get_by_role('tab',name='Display').click(timeout=20000)
    p.locator('#set-time').select_option(value,timeout=20000)
    p.locator('#panelClose').click(timeout=20000); hid(p,'#panel')
def run(p):
    p.goto('http://127.0.0.1:8765/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',100000); p.locator('#btnPlay').click(timeout=30000); vis(p,'#hud'); hid(p,'#loading')
    panel(p,'noon')
    p.wait_for_function("() => __sim.settings.time==='noon' && __sim.gameMinutes===750",timeout=20000)
    # Passive observations: linked programs and actual GPU-uploaded uniform values.
    p.wait_for_function("() => ("+GL+")().some(x=>x.mix===0)",timeout=30000)
    day=p.evaluate(GL)
    log('Day linked shader uniforms '+str(day))
    panel(p,'night')
    p.wait_for_function("() => __sim.settings.time==='night' && __sim.gameMinutes===1330",timeout=20000)
    p.wait_for_function("() => ("+GL+")().some(x=>x.mix>0 && x.mix<1)",timeout=30000)
    night=p.evaluate(GL)
    log('Night linked shader uniforms '+str(night))
    assert any(x['mix']==0 for x in day) and any(0<x['mix']<1 for x in night)
    log('PASS actual linked shader with real midday/night Settings transition')
    # Inspect the built swing seat vertices in the declared local area.
    furniture=p.evaluate("""() => {
     let seat=0, upper=0; __sim.scene.traverse(o=>{
      if(!o.isMesh||!o.geometry?.attributes?.position)return;
      const a=o.geometry.attributes.position.array;
      for(let i=0;i<a.length;i+=3) {
       const x=a[i],y=a[i+1],z=a[i+2];
       if(Math.abs(x+779.3)<.30&&Math.abs(z-533.3)<.13){
        if(Math.abs(y-.56)<.04)seat++;
        if(Math.abs(y-2.65)<.08)upper++;
       }
      }
     });return {seat,upper};
    }""")
    log('Next House built geometry local vertices '+str(furniture))
    assert furniture['seat']>0 and furniture['upper']>0,furniture
    log('PASS swing seat and branch/rope vertices in actual scene')
if __name__=='__main__':
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            p=b.new_page(viewport={'width':480,'height':420})
            pageerr=[]; shadererr=[]
            p.on('pageerror',lambda e:pageerr.append(str(e)))
            p.on('console',lambda m:shadererr.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
            try:
                run(p); assert not pageerr and not shadererr,(pageerr,shadererr)
            finally:
                log('Page errors '+str(pageerr)+' shader errors '+str(shadererr)); b.close()
    finally:
        srv.terminate();srv.wait(timeout=5)
