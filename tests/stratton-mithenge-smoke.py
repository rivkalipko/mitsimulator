"""Live integration QA: active Stratton facade and MIThenge activity, no forced player state."""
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
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView');choose(p,'Student Center','W20')
    p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
    log('W20 actual map arrival '+str(state(p)['p']))
    facades=p.evaluate("""() => {
      const s=__sim,w=s.world,parts=w.byRef.get('W20').parts.filter(b=>b.spec&&!b.hidden&&!b.duplicate);
      const meshes=w.group.children.filter(m=>m.material===w.facadeMat&&m.geometry.attributes.aFb);
      const rows=parts.map(b=>({base:b.base,top:b.wallTop,seed:b.spec.seed,type:b.spec.type,mat:b.spec.mat,count:0,minY:Infinity,maxY:-Infinity,types:{}}));
      let rendered=null;
      for(const m of meshes) {
        const p=m.geometry.attributes.position,fb=m.geometry.attributes.aFb,fa=m.geometry.attributes.aFa;
        for(let i=0;i<p.count;i++){
          const x=p.getX(i),z=p.getZ(i),y=p.getY(i),seed=fb.getW(i);
          for(let j=0;j<parts.length;j++) {
            const b=parts[j],r=rows[j];
            if(Math.abs(seed-r.seed)>.0001||x<b.minx-.10||x>b.maxx+.10||z<b.minz-.10||z>b.maxz+.10||y<b.base-.001||y>b.wallTop+.001)continue;
            const type=fb.getX(i),mat=fb.getY(i);
            if(type===r.type&&mat===r.mat){r.count++;r.minY=Math.min(r.minY,y);r.maxY=Math.max(r.maxY,y);}
            r.types[type+','+mat]=(r.types[type+','+mat]||0)+1;rendered=m;
          }
        }
      }
      s.renderer.compile(rendered,s.camera,s.scene);
      const gl=s.renderer.getContext(),pr=s.renderer.properties.get(w.facadeMat).currentProgram?.program;
      return {rows,linked:!!pr&&gl.getProgramParameter(pr,gl.LINK_STATUS)};
    }""")
    log('W20 actual facade shader attributes '+str(facades));assert facades['linked']
    for t,lo,hi in [(2,0,10.5),(6,10.5,18.5),(1,18.5,21)]:
      assert any(r['type']==t and abs(r['base']-lo)<.1 and abs(r['top']-hi)<.1 and r['count']>0 and abs(r['minY']-lo)<.15 and r['maxY']>hi-1 for r in facades['rows']),(t,facades)
    # Set ordinary clock to a known fixed mode through real settings first.
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#set-time')
    p.locator('#set-time').select_option('noon',timeout=15000)
    p.keyboard.press('Escape');hid(p,'#panel')
    p.wait_for_function("() => document.querySelector('#clock').textContent.includes('12:30')",timeout=25000)
    clock=p.locator('#clock').inner_text(timeout=10000);weather=p.locator('#weather').inner_text(timeout=10000)
    before=p.evaluate("() => ({clock:__sim.gameMinutes,settings:JSON.stringify(__sim.settings)})")
    p.locator('#btnMissions').click(timeout=30000);vis(p,'#panel')
    p.locator('[data-start="mithenge"]').click(timeout=30000);hid(p,'#panel')
    p.wait_for_function("() => __sim.inside && document.querySelector('#clock').textContent.startsWith('Preview')",timeout=35000)
    after=p.evaluate("() => ({x:__sim.player.x,y:__sim.player.y,z:__sim.player.z,yaw:__sim.cam.yaw,clock:__sim.gameMinutes,settings:JSON.stringify(__sim.settings),inside:__sim.inside})")
    preview=p.locator('#clock').inner_text(timeout=10000);weatherPreview=p.locator('#weather').inner_text(timeout=10000)
    log('MIThenge actual entry '+str({k:v for k,v in after.items() if k!='settings'})+' '+preview+' '+weatherPreview)
    assert abs(after['x']-243)<.2 and abs(after['z'])<.2 and abs(after['yaw']-math.pi/2)<.2
    assert 'Clear sky' in weatherPreview and before['clock']==after['clock'] and before['settings']==after['settings']
    # A minute of preview clock takes 6 real simulated seconds. Observe
    # visible label advance and actual alignment shaders; do not force time.
    p.wait_for_function("old => document.querySelector('#clock').textContent!==old",arg=preview,timeout=100000)
    log('MIThenge preview clock advanced '+p.locator('#clock').inner_text(timeout=10000))
    p.keyboard.down('Shift');p.keyboard.down('s')
    try:
        p.wait_for_function("() => __sim.player.x>252.1",timeout=60000)
    finally:
        p.keyboard.up('s');p.keyboard.up('Shift')
    p.wait_for_function("() => !document.querySelector('#prompt').hidden && document.querySelector('#promptText').textContent.includes('Building 8')",timeout=35000)
    log('MIThenge actual exit prompt '+p.locator('#promptText').inner_text(timeout=10000))
    p.keyboard.press('e');p.wait_for_function("() => !__sim.inside && !document.querySelector('#clock').textContent.startsWith('Preview')",timeout=35000)
    final=p.evaluate("() => ({clock:__sim.gameMinutes,settings:JSON.stringify(__sim.settings)})")
    log('MIThenge actual exit restored '+p.locator('#clock').inner_text(timeout=10000)+' '+p.locator('#weather').inner_text(timeout=10000))
    assert final==before,final
    assert clock==p.locator('#clock').inner_text(timeout=10000) and weather==p.locator('#weather').inner_text(timeout=10000)
    log('PASS actual W20 active facade/MIThenge activity clock and settings restoration. No physical site fidelity or visual quality claimed.')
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
